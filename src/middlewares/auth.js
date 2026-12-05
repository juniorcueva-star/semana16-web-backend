import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

// Exige un token valido en "Authorization: Bearer <token>".
export async function autenticar(req, res, next) {
  const [tipo, token] = (req.get('authorization') ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) throw new AppError(401, 'Inicia sesion para continuar');

  let datos;
  try {
    datos = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Sesion invalida o expirada');
  }

  // Se consulta la base para que un usuario desactivado pierda el acceso al instante.
  const usuario = await prisma.user.findUnique({
    where: { id: Number(datos.sub) },
    select: { id: true, nombres: true, email: true, rol: true, activo: true },
  });
  if (!usuario?.activo) throw new AppError(401, 'Sesion invalida o expirada');

  const { activo, ...publico } = usuario;
  req.usuario = publico;
  next();
}

// Se usa despues de autenticar: permitir('ADMIN')
export const permitir =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.usuario.rol)
      ? next()
      : next(new AppError(403, 'No tienes permiso para esta accion'));

export const soloAdmin = [autenticar, permitir('ADMIN')];
export const personal = [autenticar, permitir('ENCARGADO', 'ADMIN')];
