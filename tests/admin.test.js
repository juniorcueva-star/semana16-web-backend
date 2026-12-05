import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { after, before, describe, test } from 'node:test';
import { celda, filasCsv } from '../src/services/admin.service.js';
import { alumnoNuevo, iniciarApi, prepararBase } from './helpers.js';
import { situacion } from '../src/utils/fechas.js';
import { prisma } from '../src/config/prisma.js';

// Lee los archivos de un ZIP (como el .xlsx) para revisar su contenido.
function descomprimir(zip) {
  const partes = {};
  let i = 0;
  while (zip.readUInt32LE(i) === 0x04034b50) {
    const largo = zip.readUInt32LE(i + 18);
    const nombre = zip.readUInt16LE(i + 26);
    const inicio = i + 30 + nombre;
    partes[zip.toString('utf8', i + 30, inicio)] = inflateRawSync(zip.subarray(inicio, inicio + largo)).toString();
    i = inicio + largo;
  }
  return partes;
}

describe('estadísticas, CSV y logs', () => {
  let api;
  let admin;
  let encargado;

  before(async () => {
    await prepararBase();
    api = await iniciarApi();
    admin = await api.entrar('admin@example.com');
    encargado = await api.entrar('encargado@example.com');

    const reservar = (dni, inicio, fecha, ciclo) =>
      api.pedir('POST', '/api/reservations', {
        token: encargado,
        body: {
          courtId: 1, fecha, inicio, duracion: 60, dni,
          alumno: alumnoNuevo({ nombres: 'José', apellidos: 'Muñoz', ciclo }),
        },
      });
    const primera = await reservar('87654321', '08:00', '2099-03-01', 1);
    await reservar('87654322', '09:30', '2099-03-02', 2);
    const tercera = await reservar('87654323', '10:30', '2099-03-02', 3);
    await api.pedir('PATCH', `/api/reservations/${tercera.body.reserva.id}/cancel`, {
      token: encargado,
    });
    // La primera tiene el balón entregado y sin devolver.
    await prisma.reservation.update({
      where: { id: primera.body.reserva.id },
      data: { balonEntregadoEn: new Date() },
    });
  });

  after(() => api.cerrar());

  test('solo el admin ve estadísticas y reporte', async () => {
    for (const ruta of ['/api/admin/stats', '/api/admin/report.csv', '/api/admin/report.xlsx']) {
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
    assert.equal(body.porHora.find((h) => h.hora === '09:00').total, 1); // la de 09:30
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
    assert.match(lineas[0], /"dni";"nombres";"apellidos"/);
    assert.match(lineas[1], /"87654321";"José";"Muñoz";"987654321";"Diseño y Desarrollo de Software";"1";"60"/);
  });

  test('descarga el Excel con una hoja por cancha', async () => {
    const res = await fetch(`${api.url}/api/admin/report.xlsx`, {
      headers: { Authorization: `Bearer ${admin}` },
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /spreadsheetml/);

    const partes = descomprimir(Buffer.from(await res.arrayBuffer()));
    assert.match(partes['xl/workbook.xml'], /name="Resumen".*name="Grass A".*name="Grass B".*name="Básquet"/);
    assert.match(partes['xl/worksheets/sheet2.xml'], /José Muñoz/);
    assert.match(partes['xl/worksheets/sheet2.xml'], />87654321</);
    assert.match(partes['xl/worksheets/sheet2.xml'], />Cancelada</);
    assert.match(partes['xl/worksheets/sheet2.xml'], />Aún no empieza</);
  });

  test('sabe en qué momento está cada reserva', () => {
    const ahora = { fecha: '2026-12-05', minutos: 600 };
    const de = (fecha, inicio, fin, estado = 'CONFIRMADA') =>
      situacion({ estado, fecha, inicio, fin }, ahora);
    assert.equal(de('2026-12-05', 570, 630), 'En proceso');
    assert.equal(de('2026-12-05', 540, 600), 'Completada');
    assert.equal(de('2026-12-05', 630, 660), 'Aún no empieza');
    assert.equal(de('2026-12-04', 900, 960), 'Completada');
    assert.equal(de('2026-12-06', 480, 540), 'Aún no empieza');
    assert.equal(de('2026-12-06', 480, 540, 'CANCELADA'), 'Cancelada');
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
    assert.doesNotMatch(log, /8765432|98765|ClaveDePrueba|José/);
  });
});
