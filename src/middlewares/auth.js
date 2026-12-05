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

  req.usuario = await buscarUsuario(datos);
  if (!req.usuario) throw new AppError(401, 'Sesion invalida o expirada');
  next();
}

// Alumnos y personal están en tablas distintas: el rol del token dice dónde buscar.
async function buscarUsuario({ sub, rol }) {
  const id = Number(sub);
  const select = { id: true, nombres: true, email: true };

  if (rol === 'ALUMNO') {
    const alumno = await prisma.student.findUnique({ where: { id }, select });
    return alumno && { ...alumno, rol: 'ALUMNO' };
  }

  // Se consulta la base para que un usuario desactivado pierda el acceso al instante.
  const usuario = await prisma.user.findUnique({
    where: { id },
    select: { ...select, rol: true, activo: true },
  });
  if (!usuario?.activo) return null;

  const { activo, ...publico } = usuario;
  return publico;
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
export const soloAlumno = [autenticar, permitir('ALUMNO')];
