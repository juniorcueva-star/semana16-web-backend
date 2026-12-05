import assert from 'node:assert/strict';
import { after, beforeEach, before, describe, test } from 'node:test';
import { prisma } from '../src/config/prisma.js';
import { iniciarApi, prepararBase } from './helpers.js';

const FECHA = '2099-01-05';

describe('reservas y balón', () => {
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

  const datos = (cambios = {}) => ({
    courtId: 1,
    fecha: FECHA,
    horaInicio: 9,
    nombres: 'Ana María',
    apellidos: "Peña D'Angelo",
    dni: '01234567',
    ...cambios,
  });
  const reservar = (cambios, token = encargado) =>
    api.pedir('POST', '/api/reservations', { token, body: datos(cambios) });
  const patch = (id, accion) =>
    api.pedir('PATCH', `/api/reservations/${id}/${accion}`, { token: encargado });
  const estadoBloque = async (inicio) => {
    const res = await api.pedir('GET', `/api/courts/1/availability?fecha=${FECHA}`);
    return res.body.bloques.find((b) => b.inicio === inicio).estado;
  };

  test('registra una reserva y limpia los nombres', async () => {
    const res = await reservar({ nombres: '  Ana    María  ', balonPrestado: true });
    assert.equal(res.status, 201);
    assert.equal(res.body.reserva.alumno.nombres, 'Ana María');
    assert.equal(res.body.reserva.alumno.dni, '01234567');
    assert.equal(res.body.reserva.fin, '10:00');
    assert.equal(res.body.reserva.balonPrestado, true);
    assert.equal(await estadoBloque('09:00'), 'RESERVADA');
  });

  test('dos reservas simultáneas del mismo bloque: una 201 y otra 409', async () => {
    const [a, b] = await Promise.all([
      reservar({ dni: '11111111' }),
      reservar({ dni: '22222222' }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    const rechazada = a.status === 409 ? a : b;
    assert.equal(rechazada.body.error, 'Ese horario ya esta reservado');
    assert.equal(await prisma.reservation.count(), 1);
    // La transaccion rechazada tampoco deja un alumno a medias.
    assert.equal(await prisma.student.count(), 1);
  });

  test('un alumno solo puede tener una reserva por día', async () => {
    assert.equal((await reservar()).status, 201);
    const res = await reservar({ courtId: 2, horaInicio: 15 });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'El alumno ya tiene una reserva ese dia');
    assert.equal((await reservar({ fecha: '2099-01-06' })).status, 201);
  });

  test('el mismo alumno no puede reservar dos canchas a la vez', async () => {
    const [a, b] = await Promise.all([reservar({ courtId: 1 }), reservar({ courtId: 2 })]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    assert.equal(await prisma.reservation.count(), 1);
  });

  test('rechaza almuerzo, fuera de horario y datos inválidos con 400', async () => {
    const casos = [
      { horaInicio: 12 },
      { horaInicio: 18 },
      { horaInicio: 7 },
      { horaInicio: '9' },
      { nombres: 'Ana2' },
      { apellidos: 'P' },
      { nombres: '---' },
      { dni: '1234567' },
      { dni: '123456789' },
      { dni: 12345678 },
      { fecha: '2099-02-30' },
      { fecha: '2020-01-06' },
      { estado: 'CANCELADA' },
    ];
    for (const caso of casos) {
      assert.equal((await reservar(caso)).status, 400, JSON.stringify(caso));
    }
    assert.equal(await prisma.reservation.count(), 0);
  });

  test('no reserva canchas inexistentes ni desactivadas', async () => {
    assert.equal((await reservar({ courtId: 99 })).status, 404);
    await prisma.court.update({ where: { id: 1 }, data: { activa: false } });
    assert.equal((await reservar()).status, 409);
  });

  test('sin sesión no se puede reservar ni ver DNI', async () => {
    await reservar();
    assert.equal((await reservar({}, null)).status, 401);
    assert.equal((await api.pedir('GET', '/api/reservations')).status, 401);

    const publico = await api.pedir('GET', `/api/courts/1/availability?fecha=${FECHA}`);
    assert.doesNotMatch(publico.texto, /01234567|Ana|Peña|dni/i);
  });

  test('lista las reservas filtrando por fecha y cancha', async () => {
    await reservar();
    await reservar({ courtId: 2, dni: '22222222' });
    const listar = (query) =>
      api.pedir('GET', `/api/reservations?${query}`, { token: encargado });

    assert.equal((await listar(`fecha=${FECHA}`)).body.reservas.length, 2);
    assert.equal((await listar(`fecha=${FECHA}&courtId=2`)).body.reservas.length, 1);
    assert.equal((await listar('fecha=2099-01-06')).body.reservas.length, 0);
    assert.equal((await listar('otro=1')).status, 400);
  });

  test('cancelar libera el horario sin borrar el registro', async () => {
    const { id } = (await reservar()).body.reserva;
    const res = await patch(id, 'cancel');
    assert.equal(res.status, 200);
    assert.equal(res.body.reserva.estado, 'CANCELADA');
    assert.equal(await estadoBloque('09:00'), 'LIBRE');
    assert.equal((await patch(id, 'cancel')).status, 409);
    assert.equal((await reservar()).status, 201);
    assert.equal(await prisma.reservation.count(), 2);
    assert.equal((await patch(999, 'cancel')).status, 404);
  });

  test('la devolución solo se marca si el balón fue prestado', async () => {
    const sin = (await reservar()).body.reserva;
    assert.equal((await patch(sin.id, 'return-ball')).status, 409);

    const con = (await reservar({ dni: '22222222', horaInicio: 10, balonPrestado: true })).body
      .reserva;
    const res = await patch(con.id, 'return-ball');
    assert.equal(res.status, 200);
    assert.ok(res.body.reserva.balonDevueltoEn);
    assert.equal((await patch(con.id, 'return-ball')).status, 409);
  });
});
