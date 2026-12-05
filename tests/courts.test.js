import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { ahoraEnLima, yaPaso } from '../src/utils/fechas.js';
import { iniciarApi, prepararBase } from './helpers.js';

describe('canchas y disponibilidad', () => {
  let api;
  let admin;
  let encargado;

  before(async () => {
    await prepararBase();
    api = await iniciarApi();
    admin = await api.entrar('admin@example.com');
    encargado = await api.entrar('encargado@example.com');
  });

  after(() => api.cerrar());

  const disponibilidad = (id, fecha) =>
    api.pedir('GET', `/api/courts/${id}/availability?fecha=${fecha}`);

  test('la lista de canchas es pública', async () => {
    const res = await api.pedir('GET', '/api/courts');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.canchas.map((c) => c.nombre),
      ['Grass A', 'Grass B', 'Básquet'],
    );
  });

  test('un día futuro se divide en medias horas, con el almuerzo cerrado', async () => {
    const res = await disponibilidad(1, '2099-01-05');
    assert.equal(res.status, 200);
    assert.equal(res.body.bloques.length, 20);
    assert.deepEqual(res.body.bloques[8], { inicio: '12:00', fin: '12:30', estado: 'ALMUERZO' });
    assert.equal(res.body.bloques.filter((b) => b.estado === 'LIBRE').length, 18);
  });

  test('un día pasado aparece como PASADA', async () => {
    const res = await disponibilidad(1, '2020-01-06');
    const estados = new Set(res.body.bloques.map((b) => b.estado));
    assert.deepEqual([...estados].sort(), ['ALMUERZO', 'PASADA']);
  });

  test('la hora se calcula en Lima y la media hora en curso no es pasada', () => {
    // 20:30 UTC son las 15:30 en Lima
    const ahora = ahoraEnLima(new Date('2026-12-04T20:30:00Z'));
    assert.deepEqual(ahora, { fecha: '2026-12-04', minutos: 15 * 60 + 30 });
    assert.equal(yaPaso('2026-12-04', 15 * 60 + 30, ahora), true);
    assert.equal(yaPaso('2026-12-04', 16 * 60, ahora), false);
    // 03:00 UTC del dia 5 todavia es dia 4 en Lima
    assert.equal(ahoraEnLima(new Date('2026-12-05T03:00:00Z')).fecha, '2026-12-04');
  });

  test('rechaza fecha o id inválidos', async () => {
    assert.equal((await disponibilidad(1, '2099-02-30')).status, 400);
    assert.equal((await disponibilidad(1, 'hoy')).status, 400);
    assert.equal((await api.pedir('GET', '/api/courts/1/availability')).status, 400);
    assert.equal((await disponibilidad('abc', '2099-01-05')).status, 400);
    assert.equal((await disponibilidad(99, '2099-01-05')).status, 404);
  });

  test('solo el admin edita o desactiva canchas', async () => {
    const body = { activa: false };
    assert.equal((await api.pedir('PUT', '/api/courts/2', { body })).status, 401);
    assert.equal((await api.pedir('PUT', '/api/courts/2', { token: encargado, body })).status, 403);

    const res = await api.pedir('PUT', '/api/courts/2', { token: admin, body });
    assert.equal(res.status, 200);
    assert.equal(res.body.cancha.activa, false);

    const casos = [
      [2, {}, 400],
      [2, { deporte: 'TENIS' }, 400],
      [2, { color: 'rojo' }, 400],
      [2, { nombre: 'Básquet' }, 409],
      [99, body, 404],
    ];
    for (const [id, datos, esperado] of casos) {
      const r = await api.pedir('PUT', `/api/courts/${id}`, { token: admin, body: datos });
      assert.equal(r.status, esperado, JSON.stringify(datos));
    }
  });
});
