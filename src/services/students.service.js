import bcrypt from 'bcrypt';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { correoInstitucional } from '../utils/correo.js';
import { esDuplicado } from '../utils/erroresDb.js';
import { leerFoto } from '../utils/foto.js';
import { crearSesion } from './auth.service.js';

// Ignora mayúsculas y tildes: en el mostrador se puede haber escrito sin ellas.
const simple = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const mismoTexto = (a, b) => simple(a) === simple(b);

const YA_REGISTRADO = 'Ese DNI o correo ya está registrado. Si es tuyo, pide ayuda al encargado';

export async function registrarAlumno({ fotoDni, password, ...datos }) {
  const esperado = correoInstitucional(datos.nombres, datos.apellidos);
  if (datos.email !== esperado) {
    throw new AppError(400, `Tu correo institucional debe ser ${esperado}`);
  }
  const foto = leerFoto(fotoDni);

  if (await prisma.user.findUnique({ where: { email: datos.email } })) {
    throw new AppError(409, YA_REGISTRADO);
  }

  // Si el encargado ya lo había anotado, completa su cuenta (los nombres deben coincidir).
  const previo = await prisma.student.findUnique({ where: { dni: datos.dni } });
  if (
    previo &&
    (previo.passwordHash ||
      !mismoTexto(previo.nombres, datos.nombres) ||
      !mismoTexto(previo.apellidos, datos.apellidos))
  ) {
    throw new AppError(409, YA_REGISTRADO);
  }

  const cuenta = { ...datos, passwordHash: await bcrypt.hash(password, 12) };
  try {
    const alumno = await prisma.student.upsert({
      where: { dni: datos.dni },
      create: { ...cuenta, foto: { create: foto } },
      update: { ...cuenta, foto: { upsert: { create: foto, update: foto } } },
    });
    return crearSesion({ ...alumno, rol: 'ALUMNO' });
  } catch (error) {
    if (esDuplicado(error)) throw new AppError(409, YA_REGISTRADO);
    throw error;
  }
}

// Datos de un alumno para él mismo o para el personal (sin la clave ni la imagen).
const FICHA = {
  id: true,
  dni: true,
  nombres: true,
  apellidos: true,
  celular: true,
  carrera: true,
  ciclo: true,
  email: true,
  foto: { select: { studentId: true } },
};

async function ficha(where) {
  const alumno = await prisma.student.findUnique({ where, select: FICHA });
  if (!alumno) return null;

  const { foto, ...datos } = alumno;
  return { ...datos, tieneFoto: Boolean(foto) };
}

// Para el encargado: busca por DNI a quien llega al mostrador.
export const buscarPorDni = (dni) => ficha({ dni });

export async function obtenerFicha(id) {
  const alumno = await ficha({ id });
  if (!alumno) throw new AppError(404, 'Alumno no encontrado');
  return alumno;
}

export async function obtenerFoto(studentId) {
  const foto = await prisma.studentPhoto.findUnique({ where: { studentId } });
  if (!foto) throw new AppError(404, 'Este alumno no tiene foto del DNI');
  return { mime: foto.mime, datos: Buffer.from(foto.datos) };
}
