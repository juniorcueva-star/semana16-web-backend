import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

// Se compara contra este hash cuando el email no existe, para tardar lo mismo.
const HASH_FALSO = bcrypt.hashSync('usuario-inexistente-0', 12);

export function crearSesion({ id, nombres, email, rol }) {
  const token = jwt.sign({ rol }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(id),
    expiresIn: env.JWT_EXPIRES_IN,
  });
  return { token, usuario: { id, nombres, email, rol } };
}

// Primero se busca entre el personal y luego entre los alumnos.
async function buscarCuenta(email) {
  const personal = await prisma.user.findUnique({ where: { email } });
  if (personal) return personal;

  const alumno = await prisma.student.findUnique({ where: { email } });
  return alumno && { ...alumno, rol: 'ALUMNO', activo: true };
}

export async function iniciarSesion({ email, password }) {
  const cuenta = await buscarCuenta(email);
  const coincide = await bcrypt.compare(password, cuenta?.passwordHash ?? HASH_FALSO);

  // Mismo mensaje en todos los casos: no revela que emails existen.
  if (!cuenta || !coincide || !cuenta.activo) {
    throw new AppError(401, 'Correo o contraseña incorrectos');
  }
  return crearSesion(cuenta);
}
