import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

// Se compara contra este hash cuando el email no existe, para tardar lo mismo.
const HASH_FALSO = bcrypt.hashSync('usuario-inexistente-0', 12);

export async function iniciarSesion({ email, password }) {
  const usuario = await prisma.user.findUnique({ where: { email } });
  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_FALSO);

  // Mismo mensaje en todos los casos: no revela que emails existen.
  if (!usuario || !coincide || !usuario.activo) {
    throw new AppError(401, 'Email o contrasena incorrectos');
  }

  const token = jwt.sign({ rol: usuario.rol }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(usuario.id),
    expiresIn: env.JWT_EXPIRES_IN,
  });

  const { id, nombres, rol } = usuario;
  return { token, usuario: { id, nombres, email: usuario.email, rol } };
}
