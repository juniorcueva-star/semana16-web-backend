// Datos de ejemplo para la exposición: alumnos y reservas pasadas, de hoy y próximas.
//
// La web NO permite reservar en el pasado; este script escribe directo en la base.
// Solo agrega (no borra nada) y se puede ejecutar de nuevo el día de la exposición.
//
//   Variables: DATABASE_URL y DEMO_PASSWORD (la clave de los alumnos de ejemplo).
//   Uso:       npm run db:demo
import { existsSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { aFechaDb, aMinutos, ahoraEnLima } from '../src/utils/fechas.js';
import { correoInstitucional } from '../src/utils/correo.js';
import { password } from '../src/validators/comunes.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const datos = z
  .object({ DATABASE_URL: z.string().min(1), DEMO_PASSWORD: password })
  .safeParse(process.env);

if (!datos.success) {
  console.error('Faltan variables para los datos de ejemplo:');
  console.error(z.prettifyError(datos.error));
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: datos.data.DATABASE_URL }),
});

const SOFTWARE = 'Diseño y Desarrollo de Software';
const MINAS = 'Operaciones Mineras';
const REDES = 'Redes y Comunicaciones de Datos';

// Alumnos inventados. Cada uno tiene una carrera y ciclo distintos.
// [DNI, nombres, apellidos, carrera, ciclo]
const ALUMNOS = [
  ['70000001', 'Juan Leonor', 'Pérez Sigueñas', SOFTWARE, 2],
  ['70000002', 'Rosa', 'Díaz Torres', SOFTWARE, 4],
  ['70000003', 'Carlos', 'Quispe Mamani', SOFTWARE, 6],
  ['70000004', 'María Fernanda', 'López Ríos', MINAS, 1],
  ['70000005', 'Diego', 'Huamán Salas', MINAS, 3],
  ['70000006', 'Valeria', 'Castro Núñez', MINAS, 5],
  ['70000007', 'Luis Alberto', 'Ramos Vega', REDES, 2],
  ['70000008', 'Camila', 'Soto Paredes', REDES, 4],
  ['70000009', 'Jorge', 'Mendoza Flores', REDES, 6],
  ['70000010', 'Andrea', 'Rojas Chávez', SOFTWARE, 1],
  ['70000011', 'Miguel Ángel', 'Torres Aguilar', MINAS, 2],
  ['70000012', 'Lucía', 'Vargas Medina', REDES, 1],
];

// [orden de la cancha (0, 1 o 2), inicio, fin]
const DIA_PASADO = [
  [0, '08:00', '09:00'], [0, '10:00', '11:30'], [0, '15:00', '17:00'],
  [1, '09:00', '10:00'], [1, '13:00', '14:00'],
  [2, '11:00', '12:00'], [2, '16:00', '17:30'],
];
// Hoy se llena más, para que durante el día siempre haya alguna "En proceso".
const HOY = [
  [0, '08:00', '10:00'], [0, '10:00', '12:00'], [0, '13:00', '15:00'], [0, '15:00', '17:00'],
  [1, '08:30', '10:30'], [1, '11:00', '12:00'], [1, '13:00', '14:30'], [1, '16:00', '18:00'],
  [2, '09:00', '11:00'], [2, '13:30', '15:30'], [2, '15:30', '17:30'],
];
const PROXIMO = [[0, '09:00', '10:30'], [1, '15:00', '16:00'], [2, '10:00', '11:00']];

// Imagen de relleno que imita una tarjeta (NO es un DNI real).
function tarjetaDeRelleno(ancho = 480, alto = 300) {
  const filas = [];
  for (let y = 0; y < alto; y += 1) {
    const fila = Buffer.alloc(1 + ancho * 3);
    for (let x = 0; x < ancho; x += 1) {
      let color = [221, 230, 240];
      if (y < 45) color = [15, 92, 58];
      else if (x > 30 && x < 150 && y > 75 && y < 240) color = [150, 165, 175];
      else if (x > 180 && x < 440 && [90, 130, 170, 210].some((t) => y > t && y < t + 14)) color = [60, 80, 90];
      fila.set(color, 1 + x * 3);
    }
    filas.push(fila);
  }
  const trozo = (tipo, contenido) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), contenido]);
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(contenido.length);
    const suma = Buffer.alloc(4);
    suma.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  cabecera.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', cabecera),
    trozo('IDAT', deflateSync(Buffer.concat(filas))),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

const ahora = ahoraEnLima();
const sumarDias = (n) => {
  const dia = aFechaDb(ahora.fecha);
  dia.setUTCDate(dia.getUTCDate() + n);
  return dia.toISOString().slice(0, 10);
};
// Perú está siempre a 5 horas de UTC.
const instante = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);

async function crearAlumnos() {
  const passwordHash = await bcrypt.hash(datos.data.DEMO_PASSWORD, 12);
  const foto = { mime: 'image/png', datos: tarjetaDeRelleno() };
  const ids = [];

  for (const [i, [dni, nombres, apellidos, carrera, ciclo]] of ALUMNOS.entries()) {
    const previo = await prisma.student.findUnique({ where: { dni }, include: { foto: { select: { studentId: true } } } });
    if (previo) {
      // Si ese DNI es de otra persona, no se toca.
      if (previo.nombres === nombres) ids.push(previo.id);
      continue;
    }
    const alumno = await prisma.student.create({
      data: {
        dni, nombres, apellidos, carrera, ciclo, passwordHash,
        celular: `9${String(10_000_000 + i * 1_234_567).slice(0, 8)}`,
        email: correoInstitucional(nombres, apellidos),
        foto: { create: foto },
      },
    });
    ids.push(alumno.id);
  }
  return ids;
}

// Agrega una reserva solo si no choca con nada. Devuelve 1 si la creó.
async function reservar({ courtId, studentId, fecha, inicio, fin, estado = 'CONFIRMADA', sinDevolver }) {
  const [inicioMin, finMin] = [aMinutos(inicio), aMinutos(fin)];
  const choque = await prisma.reservation.findFirst({
    where: {
      fecha: aFechaDb(fecha),
      OR: [
        { studentId },
        { courtId, estado: 'CONFIRMADA', inicioMin: { lt: finMin }, finMin: { gt: inicioMin } },
      ],
    },
  });
  if (choque) return 0;

  const empezo = fecha < ahora.fecha || (fecha === ahora.fecha && inicioMin <= ahora.minutos);
  const termino = fecha < ahora.fecha || (fecha === ahora.fecha && finMin <= ahora.minutos);
  const conBalon = estado === 'CONFIRMADA' && empezo;

  await prisma.reservation.create({
    data: {
      courtId, studentId, estado, inicioMin, finMin,
      fecha: aFechaDb(fecha),
      balonEntregadoEn: conBalon ? instante(fecha, inicio) : null,
      balonDevueltoEn: conBalon && termino && !sinDevolver ? instante(fecha, fin) : null,
      createdAt: new Date(Math.min(instante(fecha, '07:00').getTime() - 36_000_000, Date.now())),
    },
  });
  return 1;
}

try {
  const canchas = await prisma.court.findMany({ orderBy: { id: 'asc' }, take: 3 });
  if (canchas.length < 3) throw new Error('Primero crea las canchas con: npm run db:seed');

  const alumnos = await crearAlumnos();
  let creadas = 0;
  let turno = 0;

  const llenar = async (dias, horario, extra = () => ({})) => {
    const fecha = sumarDias(dias);
    for (const [i, [cancha, inicio, fin]] of horario.entries()) {
      creadas += await reservar({
        courtId: canchas[cancha].id,
        studentId: alumnos[turno % alumnos.length],
        fecha, inicio, fin,
        ...extra(i),
      });
      turno += 1;
    }
  };

  for (let dias = -10; dias < 0; dias += 1) {
    await llenar(dias, DIA_PASADO, (i) => ({
      // Cada día hay una cancelada, y ayer quedó un balón sin devolver.
      estado: i === (dias + 70) % 7 ? 'CANCELADA' : 'CONFIRMADA',
      sinDevolver: dias === -1 && i === 3,
    }));
  }
  await llenar(0, HOY);
  await llenar(1, PROXIMO);
  await llenar(2, PROXIMO, (i) => ({ estado: i === 1 ? 'CANCELADA' : 'CONFIRMADA' }));

  console.log(`Listo: ${alumnos.length} alumnos de ejemplo y ${creadas} reservas nuevas.`);
} finally {
  await prisma.$disconnect();
}
