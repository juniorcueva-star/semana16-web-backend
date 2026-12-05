import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import app from '../src/app.js';

describe('base de la API', () => {
  let servidor;
  let url;

  before(async () => {
    await new Promise((resolve) => {
      servidor = app.listen(0, resolve);
    });
    url = `http://127.0.0.1:${servidor.address().port}`;
  });

  after(() => servidor.close());

  const enviar = (cuerpo) =>
    fetch(`${url}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: cuerpo,
    });

  test('GET /api/health responde 200', async () => {
    const res = await fetch(`${url}/api/health`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).status, 'ok');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  test('una ruta inexistente responde 404 en JSON', async () => {
    const res = await fetch(`${url}/api/no-existe`);
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Ruta no encontrada' });
  });

  test('un JSON mal formado responde 400 sin detalles internos', async () => {
    const res = await enviar('{"mal":');
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'JSON mal formado' });
  });

  test('un body demasiado grande responde 413', async () => {
    const res = await enviar(JSON.stringify({ dato: 'x'.repeat(20_000) }));
    assert.equal(res.status, 413);
  });
});
