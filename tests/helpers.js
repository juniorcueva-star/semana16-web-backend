import bcrypt from 'bcrypt';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

export const CLAVE = 'ClaveDePrueba123';

// Vacia la base temporal y crea los usuarios y canchas de partida.
export async function prepararBase() {
  // Seguro: estas pruebas borran datos y solo deben correr con "npm test".
  if (process.env.NODE_ENV !== 'test') throw new Error('Ejecuta las pruebas con "npm test"');

  await prisma.$executeRawUnsafe(
    'TRUNCATE "Reservation", "Student", "Court", "User" RESTART IDENTITY CASCADE',
  );
  const passwordHash = await bcrypt.hash(CLAVE, 4);
  await prisma.user.createMany({
    data: [
      { nombres: 'Admin', email: 'admin@example.com', passwordHash, rol: 'ADMIN' },
      { nombres: 'Encargado', email: 'encargado@example.com', passwordHash },
    ],
  });
  await prisma.court.createMany({
    data: [
      { nombre: 'Grass A', deporte: 'FUTBOL' },
      { nombre: 'Grass B', deporte: 'FUTBOL' },
      { nombre: 'Básquet', deporte: 'BASQUET' },
    ],
  });
}

export async function iniciarApi() {
  let servidor;
  await new Promise((resolve) => {
    servidor = app.listen(0, resolve);
  });
  const url = `http://127.0.0.1:${servidor.address().port}`;

  async function pedir(metodo, ruta, { token, body, headers } = {}) {
    const res = await fetch(url + ruta, {
      method: metodo,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const texto = await res.text();
    const esJson = res.headers.get('content-type')?.includes('application/json');
    return { status: res.status, headers: res.headers, texto, body: esJson ? JSON.parse(texto) : null };
  }

  async function entrar(email) {
    const res = await pedir('POST', '/api/auth/login', { body: { email, password: CLAVE } });
    return res.body.token;
  }

  return {
    url,
    pedir,
    entrar,
    async cerrar() {
      servidor.close();
      await prisma.$disconnect();
    },
  };
}

export const SOFTWARE = 'Diseño y Desarrollo de Software';
export const MINAS = 'Operaciones Mineras';

// Datos de un alumno que el encargado anota en el mostrador.
export const alumnoNuevo = (cambios = {}) => ({
  nombres: 'Ana María',
  apellidos: "Peña D'Angelo",
  celular: '987654321',
  carrera: SOFTWARE,
  ciclo: 3,
  ...cambios,
});
