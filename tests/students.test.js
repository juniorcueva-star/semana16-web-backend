import assert from 'node:assert/strict';
import { after, beforeEach, before, describe, test } from 'node:test';
import { prisma } from '../src/config/prisma.js';
import { correoInstitucional } from '../src/utils/correo.js';
import { alumnoNuevo, CLAVE, iniciarApi, prepararBase, SOFTWARE } from './helpers.js';

const FECHA = '2099-01-05';
// Solo la firma de un PNG seguida de relleno: basta para probar la carga.
const foto = (bytes = 64) =>
  `data:image/png;base64,${Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(bytes),
  ]).toString('base64')}`;

describe('cuentas y reservas de alumnos', () => {
  let api;

  before(async () => {
    api = await iniciarApi();
  });

  beforeEach(() => prepararBase());

  after(() => api.cerrar());

  const datos = (cambios = {}) => ({
    nombres: 'Juan Leonor',
    apellidos: 'Pérez Sigueñas',
    dni: '70000001',
    celular: '987654321',
    carrera: SOFTWARE,
    ciclo: 2,
    email: 'juan.perez@tecsup.edu.pe',
    password: CLAVE,
    fotoDni: foto(),
    ...cambios,
  });
  const registrar = (cambios) => api.pedir('POST', '/api/auth/register', { body: datos(cambios) });
  const turno = (cambios = {}) => ({ courtId: 1, fecha: FECHA, inicio: '09:00', duracion: 60, ...cambios });
  const reservar = (token, cambios) =>
    api.pedir('POST', '/api/me/reservations', { token, body: turno(cambios) });

  test('arma el correo con el primer nombre y el primer apellido', () => {
    assert.equal(correoInstitucional('Juan Leonor', 'Pérez Sigueñas'), 'juan.perez@tecsup.edu.pe');
    assert.equal(correoInstitucional('MARÍA', 'Núñez'), 'maria.nunez@tecsup.edu.pe');
    assert.equal(correoInstitucional('Luis', "D'Angelo Ruiz"), 'luis.dangelo@tecsup.edu.pe');
    assert.equal(correoInstitucional('Rosa', 'De la Cruz Soto'), 'rosa.delacruz@tecsup.edu.pe');
  });

  test('la lista de carreras es pública', async () => {
    const { body } = await api.pedir('GET', '/api/careers');
    assert.equal(body.carreras.length, 25);
    assert.equal(body.carreras.filter((c) => c.ciclos === 6).length, 19);
    assert.equal(body.carreras.filter((c) => c.ciclos === 4).length, 6);
  });

  test('se registra y luego entra con su correo institucional', async () => {
    const res = await registrar({ fotoDni: foto(300_000) });
    assert.equal(res.status, 201, res.texto);
    assert.equal(res.body.usuario.rol, 'ALUMNO');
    assert.ok(res.body.token);
    assert.doesNotMatch(res.texto, /passwordHash|\$2b\$/);

    const login = await api.pedir('POST', '/api/auth/login', {
      body: { email: 'JUAN.PEREZ@tecsup.edu.pe', password: CLAVE },
    });
    assert.equal(login.status, 200);
    const perfil = await api.pedir('GET', '/api/auth/me', { token: login.body.token });
    assert.equal(perfil.body.usuario.rol, 'ALUMNO');
    assert.equal(await prisma.studentPhoto.count(), 1);
  });

  test('rechaza registros incompletos o con datos inválidos', async () => {
    const casos = [
      { email: 'jperez@tecsup.edu.pe' },
      { email: 'juan.perez@gmail.com' },
      { dni: '123' },
      { celular: '812345678' },
      { carrera: 'Otra carrera' },
      { ciclo: 7 },
      { ciclo: '2' },
      { password: 'corta1' },
      { fotoDni: undefined },
      { fotoDni: 'data:image/png;base64,aG9sYQ==' }, // no es una imagen
      { fotoDni: 'data:image/svg+xml;base64,aG9sYQ==' },
      { fotoDni: foto(720 * 1024) },
      { rol: 'ADMIN' },
    ];
    for (const caso of casos) {
      assert.equal((await registrar(caso)).status, 400, Object.keys(caso)[0]);
    }
    assert.equal(await prisma.student.count(), 0);
  });

  test('no repite DNI ni correo, ni usa el correo del personal', async () => {
    assert.equal((await registrar()).status, 201);
    assert.equal((await registrar()).status, 409);
    assert.equal((await registrar({ dni: '70000002' })).status, 409);

    await prisma.user.update({
      where: { email: 'encargado@example.com' },
      data: { email: 'maria.soto@tecsup.edu.pe' },
    });
    const res = await registrar({
      dni: '70000003', nombres: 'María', apellidos: 'Soto', email: 'maria.soto@tecsup.edu.pe',
    });
    assert.equal(res.status, 409);
  });

  test('completa la cuenta de quien ya anotó el encargado, si los nombres coinciden', async () => {
    const encargado = await api.entrar('encargado@example.com');
    await api.pedir('POST', '/api/reservations', {
      token: encargado,
      body: {
        ...turno(),
        dni: '70000001',
        alumno: alumnoNuevo({ nombres: 'Juan Leonor', apellidos: 'Perez Siguenas' }),
      },
    });
    const ajeno = await registrar({ nombres: 'Pedro', email: 'pedro.perez@tecsup.edu.pe' });
    assert.equal(ajeno.status, 409);

    const res = await registrar();
    assert.equal(res.status, 201);
    const mias = await api.pedir('GET', '/api/me/reservations', { token: res.body.token });
    assert.equal(mias.body.reservas.length, 1);
    assert.equal(await prisma.student.count(), 1);
  });

  test('reserva para sí mismo, ve lo suyo y cancela', async () => {
    const { token } = (await registrar()).body;
    const res = await reservar(token, { duracion: 120 });
    assert.equal(res.status, 201, res.texto);
    assert.equal(res.body.reserva.fin, '11:00');
    assert.equal(res.body.reserva.registradaPor, 'El alumno');
    assert.equal((await reservar(token, { courtId: 2, inicio: '15:00' })).status, 409);
    assert.equal((await reservar(token, { duracion: 150 })).status, 400);
    assert.equal((await reservar(token, { dni: '11111111' })).status, 400);

    const otro = (await registrar({
      dni: '70000002', nombres: 'Rosa', apellidos: 'Díaz', email: 'rosa.diaz@tecsup.edu.pe',
    })).body.token;
    // Misma carrera y ciclo: no puede ir justo después.
    assert.equal((await reservar(otro, { inicio: '11:00' })).status, 409);

    const { id } = res.body.reserva;
    const cancelar = (quien) =>
      api.pedir('PATCH', `/api/me/reservations/${id}/cancel`, { token: quien });
    assert.equal((await cancelar(otro)).status, 404);
    assert.equal((await cancelar(token)).status, 200);
    assert.equal((await reservar(otro, { inicio: '11:00' })).status, 201);
  });

  test('un alumno no entra a lo del personal, ni el personal a lo del alumno', async () => {
    const { token, usuario } = (await registrar()).body;
    const encargado = await api.entrar('encargado@example.com');
    const admin = await api.entrar('admin@example.com');

    for (const [metodo, ruta] of [
      ['GET', '/api/reservations'],
      ['PATCH', '/api/reservations/1/cancel'],
      ['GET', `/api/students/${usuario.id}/photo`],
      ['GET', '/api/admin/stats'],
      ['POST', '/api/users'],
    ]) {
      assert.equal((await api.pedir(metodo, ruta, { token })).status, 403, ruta);
    }
    // El id 1 del alumno no le da los permisos del usuario 1 (el admin).
    assert.equal(usuario.id, 1);
    assert.equal((await api.pedir('GET', '/api/me/reservations', { token: encargado })).status, 403);

    const fotoRuta = `/api/students/${usuario.id}/photo`;
    assert.equal((await api.pedir('GET', fotoRuta)).status, 401);
    for (const quien of [encargado, admin]) {
      const res = await api.pedir('GET', fotoRuta, { token: quien });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'image/png');
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
  });

  test('el alumno ve sus datos y su foto, y nadie más sin permiso', async () => {
    const { token } = (await registrar()).body;
    const { body, texto } = await api.pedir('GET', '/api/me', { token });
    assert.equal(body.alumno.dni, '70000001');
    assert.equal(body.alumno.email, 'juan.perez@tecsup.edu.pe');
    assert.equal(body.alumno.tieneFoto, true);
    assert.doesNotMatch(texto, /passwordHash|\$2b\$|datos/);

    const mia = await api.pedir('GET', '/api/me/photo', { token });
    assert.equal(mia.status, 200);
    assert.equal(mia.headers.get('cache-control'), 'no-store');

    assert.equal((await api.pedir('GET', '/api/me')).status, 401);
    assert.equal((await api.pedir('GET', '/api/me/photo')).status, 401);
    const encargado = await api.entrar('encargado@example.com');
    assert.equal((await api.pedir('GET', '/api/me', { token: encargado })).status, 403);
  });

  test('el encargado ve los datos y el historial de cada alumno', async () => {
    const { token, usuario } = (await registrar()).body;
    const encargado = await api.entrar('encargado@example.com');
    const primera = (await reservar(token)).body.reserva;
    await reservar(token, { fecha: '2099-01-06', courtId: 2 });
    await api.pedir('PATCH', `/api/me/reservations/${primera.id}/cancel`, { token });

    const ruta = `/api/students/${usuario.id}/history`;
    const res = await api.pedir('GET', ruta, { token: encargado });
    assert.equal(res.status, 200);
    assert.equal(res.body.alumno.dni, '70000001');
    assert.deepEqual(
      res.body.reservas.map((r) => [r.fecha, r.estado]),
      [['2099-01-06', 'CONFIRMADA'], [FECHA, 'CANCELADA']],
    );

    // Un alumno no puede mirar el historial de nadie, ni siquiera por esta ruta.
    assert.equal((await api.pedir('GET', ruta, { token })).status, 403);
    assert.equal((await api.pedir('GET', ruta)).status, 401);
    assert.equal((await api.pedir('GET', '/api/students/999/history', { token: encargado })).status, 404);
  });

  test('el admin no puede crear un encargado con el correo de un alumno', async () => {
    await registrar();
    const admin = await api.entrar('admin@example.com');
    const res = await api.pedir('POST', '/api/users', {
      token: admin,
      body: { nombres: 'Juan', email: 'juan.perez@tecsup.edu.pe', password: CLAVE },
    });
    assert.equal(res.status, 409);
  });
});
