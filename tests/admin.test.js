import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { celda, filasCsv } from '../src/services/admin.service.js';
import { iniciarApi, prepararBase } from './helpers.js';

describe('estadísticas, CSV y logs', () => {
  let api;
  let admin;
  let encargado;

  before(async () => {
    await prepararBase();
    api = await iniciarApi();
    admin = await api.entrar('admin@example.com');
    encargado = await api.entrar('encargado@example.com');

    const reservar = (dni, horaInicio, fecha, balonPrestado = false) =>
      api.pedir('POST', '/api/reservations', {
        token: encargado,
        body: {
          courtId: 1, fecha, horaInicio, dni, balonPrestado,
          nombres: 'José', apellidos: 'Muñoz',
        },
      });
    await reservar('87654321', 8, '2099-03-01', true);
    await reservar('87654322', 9, '2099-03-02');
    const tercera = await reservar('87654323', 10, '2099-03-02');
    await api.pedir('PATCH', `/api/reservations/${tercera.body.reserva.id}/cancel`, {
      token: encargado,
    });
  });

  after(() => api.cerrar());

  test('solo el admin ve estadísticas y reporte', async () => {
    for (const ruta of ['/api/admin/stats', '/api/admin/report.csv']) {
      assert.equal((await api.pedir('GET', ruta)).status, 401);
      assert.equal((await api.pedir('GET', ruta, { token: encargado })).status, 403);
    }
  });

  test('calcula totales y permite filtrar por rango', async () => {
    const { body } = await api.pedir('GET', '/api/admin/stats', { token: admin });
    assert.deepEqual(body.totales, { confirmadas: 2, canceladas: 1, balonesPendientes: 1 });
    assert.equal(body.porCancha[0].total, 2);
    assert.equal(body.porCancha[1].total, 0);
    assert.equal(body.porHora.length, 9);
    assert.deepEqual(body.porDia, [
      { fecha: '2099-03-01', total: 1 },
      { fecha: '2099-03-02', total: 1 },
    ]);

    const filtrado = await api.pedir('GET', '/api/admin/stats?desde=2099-03-02', { token: admin });
    assert.equal(filtrado.body.totales.confirmadas, 1);

    const alReves = '/api/admin/stats?desde=2099-03-02&hasta=2099-03-01';
    assert.equal((await api.pedir('GET', alReves, { token: admin })).status, 400);
  });

  test('descarga el reporte CSV', async () => {
    const res = await api.pedir('GET', '/api/admin/report.csv', { token: admin });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/csv/);
    assert.match(res.headers.get('content-disposition'), /attachment/);

    const lineas = res.texto.trim().split('\r\n');
    assert.equal(lineas.length, 4);
    assert.match(lineas[0], /"dni","nombres","apellidos"/);
    assert.match(lineas[1], /"87654321","José","Muñoz","SI"/);
  });

  test('el CSV recorre todos los lotes y neutraliza fórmulas', async () => {
    const filas = [];
    for await (const fila of filasCsv({}, 2)) filas.push(fila);
    assert.equal(filas.length, 4);
    assert.equal(celda('=1+1'), `"'=1+1"`);
    assert.equal(celda('di "hola"'), '"di ""hola"""');
  });

  test('el log en archivo no contiene DNI ni contraseñas', async () => {
    await api.pedir('GET', '/api/reservations/87654321?dni=87654321', { token: admin });
    await new Promise((resolve) => setTimeout(resolve, 200));

    const log = await readFile(join(process.env.LOG_DIR, 'app.log'), 'utf8');
    assert.match(log, /INFO POST \/api\/reservations 201/);
    assert.doesNotMatch(log, /8765432|ClaveDePrueba|José/);
  });
});
