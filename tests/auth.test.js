import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { CLAVE, iniciarApi, prepararBase } from './helpers.js';

describe('autenticación, roles y seguridad', () => {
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

  const login = (body) => api.pedir('POST', '/api/auth/login', { body });
  const nuevo = { nombres: 'María Núñez', email: 'maria@example.com', password: 'Segura1234' };

  test('login correcto devuelve token y nunca el hash', async () => {
    const res = await login({ email: ' ADMIN@example.com ', password: CLAVE });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.rol, 'ADMIN');
    assert.doesNotMatch(res.texto, /passwordHash|\$2b\$/);
  });

  test('clave errónea y email inexistente responden igual', async () => {
    const a = await login({ email: 'admin@example.com', password: 'otra12345' });
    const b = await login({ email: 'nadie@example.com', password: 'otra12345' });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.deepEqual(a.body, b.body);
  });

  test('login rechaza campos desconocidos', async () => {
    const res = await login({ email: 'admin@example.com', password: CLAVE, rol: 'ADMIN' });
    assert.equal(res.status, 400);
  });

  test('/me exige un token válido y no vencido', async () => {
    assert.equal((await api.pedir('GET', '/api/auth/me')).status, 401);
    assert.equal((await api.pedir('GET', '/api/auth/me', { token: 'falso' })).status, 401);

    const vencido = jwt.sign({ sub: '1', exp: 1 }, process.env.JWT_SECRET);
    assert.equal((await api.pedir('GET', '/api/auth/me', { token: vencido })).status, 401);

    const res = await api.pedir('GET', '/api/auth/me', { token: encargado });
    assert.equal(res.body.usuario.email, 'encargado@example.com');
  });

  test('solo el admin crea usuarios, siempre como encargado', async () => {
    assert.equal((await api.pedir('POST', '/api/users', { body: nuevo })).status, 401);
    const prohibido = await api.pedir('POST', '/api/users', { token: encargado, body: nuevo });
    assert.equal(prohibido.status, 403);

    const creado = await api.pedir('POST', '/api/users', { token: admin, body: nuevo });
    assert.equal(creado.status, 201);
    assert.equal(creado.body.usuario.rol, 'ENCARGADO');
    assert.equal(creado.body.usuario.passwordHash, undefined);

    const repetido = await api.pedir('POST', '/api/users', { token: admin, body: nuevo });
    assert.equal(repetido.status, 409);
  });

  test('rechaza datos de usuario inválidos', async () => {
    const casos = [
      { ...nuevo, nombres: 'Juan2' },
      { ...nuevo, email: 'sin-arroba' },
      { ...nuevo, password: 'corta1' },
      { ...nuevo, password: 'sololetras' },
      { ...nuevo, rol: 'ADMIN' },
    ];
    for (const body of casos) {
      const res = await api.pedir('POST', '/api/users', { token: admin, body });
      assert.equal(res.status, 400);
    }
  });

  test('envía cabeceras de helmet y CORS solo para el frontend', async () => {
    const res = await api.pedir('GET', '/api/health', {
      headers: { Origin: 'https://otro-sitio.example' },
    });
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  });

  test('limita los intentos fallidos de login', async () => {
    const body = { email: 'victima@example.com', password: 'mala12345' };
    for (let i = 0; i < 10; i += 1) assert.equal((await login(body)).status, 401);
    assert.equal((await login(body)).status, 429);
  });
});
