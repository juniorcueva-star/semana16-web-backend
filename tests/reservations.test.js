import assert from 'node:assert/strict';
import { after, beforeEach, before, describe, test } from 'node:test';
import { prisma } from '../src/config/prisma.js';
import { ahoraEnLima, aFechaDb } from '../src/utils/fechas.js';
import { alumnoNuevo, iniciarApi, MINAS, prepararBase, SOFTWARE } from './helpers.js';

const FECHA = '2099-01-05';

describe('reservas del encargado y balón', () => {
  let api;
  let encargado;

  before(async () => {
    api = await iniciarApi();
  });

  beforeEach(async () => {
    await prepararBase();
    encargado = await api.entrar('encargado@example.com');
  });

  after(() => api.cerrar());

  // Cada alumno de prueba es de un ciclo distinto, salvo que se pida lo contrario.
  const datos = (cambios = {}) => ({
    courtId: 1,
    fecha: FECHA,
    inicio: '09:00',
    duracion: 60,
    dni: '01234567',
    alumno: alumnoNuevo(),
    ...cambios,
  });
  const reservar = (cambios, token = encargado) =>
    api.pedir('POST', '/api/reservations', { token, body: datos(cambios) });
  const otro = (dni, cambios = {}, alumno = {}) =>
    reservar({ dni, alumno: alumnoNuevo({ ciclo: Number(dni[0]) % 6 || 6, ...alumno }), ...cambios });
  const patch = (id, accion, body) =>
    api.pedir('PATCH', `/api/reservations/${id}/${accion}`, { token: encargado, body });
  const estados = async (...horas) => {
    const res = await api.pedir('GET', `/api/courts/1/availability?fecha=${FECHA}`);
    return horas.map((h) => res.body.bloques.find((b) => b.inicio === h).estado);
  };

  test('registra una reserva y limpia los nombres', async () => {
    const res = await reservar({ alumno: alumnoNuevo({ nombres: '  Ana    María  ' }) });
    assert.equal(res.status, 201);
    const { reserva } = res.body;
    assert.equal(reserva.alumno.nombres, 'Ana María');
    assert.equal(reserva.alumno.dni, '01234567');
    assert.equal(reserva.alumno.carrera, SOFTWARE);
    assert.equal(reserva.fin, '10:00');
    assert.equal(reserva.registradaPor, 'Encargado');
    assert.deepEqual(await estados('08:30', '09:00', '09:30', '10:00'), [
      'LIBRE', 'RESERVADA', 'RESERVADA', 'LIBRE',
    ]);
  });

  test('permite media hora, una hora, hora y media o dos horas', async () => {
    const casos = [
      ['11111111', '08:00', 30, '08:30'],
      ['22222222', '09:00', 90, '10:30'],
      ['33333333', '13:00', 120, '15:00'],
    ];
    for (const [dni, inicio, duracion, fin] of casos) {
      const res = await otro(dni, { inicio, duracion });
      assert.equal(res.status, 201, res.texto);
      assert.equal(res.body.reserva.fin, fin);
    }
  });

  test('rechaza almuerzo, más de 2 horas y datos inválidos con 400', async () => {
    const casos = [
      { inicio: '12:00' },
      { inicio: '11:30', duracion: 60 }, // cruza el almuerzo
      { inicio: '17:30', duracion: 60 }, // cruza el cierre
      { inicio: '07:30' },
      { inicio: '18:00' },
      { inicio: '09:15' },
      { inicio: 9 },
      { duracion: 150 },
      { duracion: 45 },
      { duracion: 0 },
      { alumno: alumnoNuevo({ nombres: 'Ana2' }) },
      { alumno: alumnoNuevo({ apellidos: 'P' }) },
      { alumno: alumnoNuevo({ celular: '123456789' }) },
      { alumno: alumnoNuevo({ carrera: 'Cocina' }) },
      { alumno: alumnoNuevo({ ciclo: 7 }) },
      { alumno: alumnoNuevo({ carrera: 'Mecánica Industrial', ciclo: 5 }) }, // solo 4 ciclos
      { alumno: undefined }, // DNI desconocido sin datos
      { dni: '1234567' },
      { dni: 12345678 },
      { fecha: '2099-02-30' },
      { fecha: '2020-01-06' },
      { estado: 'CANCELADA' },
    ];
    for (const caso of casos) {
      assert.equal((await reservar(caso)).status, 400, JSON.stringify(caso));
    }
    assert.equal(await prisma.reservation.count(), 0);
    assert.equal(await prisma.student.count(), 0);
  });

  test('no deja cruzar horarios, aunque sean peticiones simultáneas', async () => {
    const [a, b] = await Promise.all([
      otro('11111111', { inicio: '09:00', duracion: 60 }),
      otro('22222222', { inicio: '09:30', duracion: 60 }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    const rechazada = a.status === 409 ? a : b;
    assert.equal(rechazada.body.error, 'Ese horario ya está reservado');
    assert.equal(await prisma.reservation.count(), 1);
    // La transacción rechazada tampoco deja un alumno a medias.
    assert.equal(await prisma.student.count(), 1);
  });

  test('la base de datos también rechaza un cruce directo', async () => {
    const { reserva } = (await reservar()).body;
    const copia = await prisma.student.create({
      data: { dni: '99999999', nombres: 'Luis', apellidos: 'Rojas' },
    });
    await assert.rejects(
      prisma.reservation.create({
        data: {
          courtId: reserva.cancha.id,
          studentId: copia.id,
          fecha: aFechaDb(FECHA),
          inicioMin: 570,
          finMin: 630,
        },
      }),
    );
  });

  test('misma carrera y ciclo no pueden ir seguidos en una cancha', async () => {
    const igual = { carrera: SOFTWARE, ciclo: 3 };
    assert.equal((await reservar({ inicio: '09:00' })).status, 201);

    const despues = await otro('11111111', { inicio: '10:00' }, igual);
    assert.equal(despues.status, 409);
    assert.match(despues.body.error, /misma carrera y ciclo/);
    assert.equal((await otro('11111111', { inicio: '08:00' }, igual)).status, 409);

    // Sí puede: otro ciclo, otra carrera, otra cancha o con un hueco en medio.
    assert.equal((await otro('22222222', { inicio: '10:00' }, { ciclo: 4 })).status, 201);
    assert.equal((await otro('33333333', { inicio: '08:00' }, { carrera: MINAS, ciclo: 3 })).status, 201);
    assert.equal((await otro('44444444', { courtId: 2, inicio: '10:00' }, igual)).status, 201);
    assert.equal((await otro('55555555', { inicio: '14:00' }, igual)).status, 201);
    assert.equal((await otro('66666666', { inicio: '15:30' }, igual)).status, 201);
  });

  test('dos de la misma carrera y ciclo pidiendo turnos seguidos a la vez: entra uno', async () => {
    const igual = { carrera: SOFTWARE, ciclo: 3 };
    const [a, b] = await Promise.all([
      otro('11111111', { inicio: '09:00' }, igual),
      otro('22222222', { inicio: '10:00' }, igual),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  });

  test('un alumno solo puede tener una reserva por día', async () => {
    assert.equal((await reservar()).status, 201);
    const res = await reservar({ courtId: 2, inicio: '15:00' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'Ya hay una reserva de este alumno para ese día');
    assert.equal((await reservar({ fecha: '2099-01-06' })).status, 201);
  });

  test('el mismo alumno no puede reservar dos canchas a la vez', async () => {
    await reservar({ fecha: '2099-01-04' });
    const [a, b] = await Promise.all([reservar({ courtId: 1 }), reservar({ courtId: 2 })]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    assert.equal(await prisma.reservation.count(), 2);
  });

  test('un alumno ya registrado se reserva solo con su DNI', async () => {
    await reservar();
    const res = await reservar({ fecha: '2099-01-06', alumno: undefined });
    assert.equal(res.status, 201);
    assert.equal(res.body.reserva.alumno.nombres, 'Ana María');

    const buscar = (dni, token = encargado) =>
      api.pedir('POST', '/api/students/search', { token, body: { dni } });
    assert.equal((await buscar('01234567')).body.alumno.ciclo, 3);
    assert.equal((await buscar('01234567')).body.alumno.tieneFoto, false);
    assert.equal((await buscar('00000000')).body.alumno, null);
    assert.equal((await buscar('01234567', null)).status, 401);
  });

  test('no reserva canchas inexistentes ni desactivadas', async () => {
    assert.equal((await reservar({ courtId: 99 })).status, 404);
    await prisma.court.update({ where: { id: 1 }, data: { activa: false } });
    assert.equal((await reservar()).status, 409);
  });

  test('sin sesión no se puede reservar ni ver datos personales', async () => {
    await reservar();
    assert.equal((await reservar({}, null)).status, 401);
    assert.equal((await api.pedir('GET', '/api/reservations')).status, 401);

    const publico = await api.pedir('GET', `/api/courts/1/availability?fecha=${FECHA}`);
    assert.doesNotMatch(publico.texto, /01234567|987654321|Ana|Peña|dni|Software/i);
  });

  test('historial por rango de fechas y cancha', async () => {
    await reservar();
    await otro('22222222', { courtId: 2, fecha: '2099-01-07' });
    const listar = (query) => api.pedir('GET', `/api/reservations?${query}`, { token: encargado });

    assert.equal((await listar(`fecha=${FECHA}`)).body.reservas.length, 1);
    const todo = (await listar('desde=2099-01-01&hasta=2099-01-31')).body.reservas;
    assert.deepEqual(todo.map((r) => r.fecha), ['2099-01-07', FECHA]);
    assert.equal((await listar('desde=2099-01-01&courtId=2')).body.reservas.length, 1);
    assert.equal((await listar('desde=2099-02-01&hasta=2099-01-01')).status, 400);
    assert.equal((await listar('otro=1')).status, 400);
  });

  test('cancelar libera el horario sin borrar el registro', async () => {
    const { id } = (await reservar()).body.reserva;
    const res = await patch(id, 'cancel');
    assert.equal(res.status, 200);
    assert.equal(res.body.reserva.estado, 'CANCELADA');
    assert.deepEqual(await estados('09:00'), ['LIBRE']);
    assert.equal((await patch(id, 'cancel')).status, 409);
    assert.equal((await reservar()).status, 201);
    assert.equal(await prisma.reservation.count(), 2);
    assert.equal((await patch(999, 'cancel')).status, 404);
  });

  test('el balón se entrega y se devuelve, y se puede corregir un error', async () => {
    const { id } = (await reservar()).body.reserva;
    // No se puede entregar antes del día de la reserva.
    assert.equal((await patch(id, 'ball', { entregado: true })).status, 409);
    await prisma.reservation.update({
      where: { id },
      data: { fecha: aFechaDb(ahoraEnLima().fecha) },
    });

    const balon = (body) => patch(id, 'ball', body);
    assert.equal((await balon({ devuelto: true })).status, 409);

    const entregado = await balon({ entregado: true });
    assert.equal(entregado.status, 200);
    assert.ok(entregado.body.reserva.balonEntregadoEn);
    assert.equal((await balon({ entregado: true })).status, 409);

    assert.ok((await balon({ devuelto: true })).body.reserva.balonDevueltoEn);
    assert.equal((await balon({ devuelto: true })).status, 409);
    assert.equal((await balon({ entregado: false })).status, 409);

    assert.equal((await balon({ devuelto: false })).body.reserva.balonDevueltoEn, null);
    assert.equal((await balon({ entregado: false })).body.reserva.balonEntregadoEn, null);

    assert.equal((await balon({})).status, 400);
    assert.equal((await balon({ entregado: true, devuelto: true })).status, 400);
    assert.equal((await patch(999, 'ball', { entregado: true })).status, 404);
  });
});
