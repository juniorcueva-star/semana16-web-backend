import bcrypt from 'bcrypt';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { esDuplicado } from '../utils/erroresDb.js';

export async function crearEncargado({ nombres, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    return await prisma.user.create({
      data: { nombres, email, passwordHash, rol: 'ENCARGADO' },
      select: { id: true, nombres: true, email: true, rol: true, activo: true },
    });
  } catch (error) {
    if (esDuplicado(error)) throw new AppError(409, 'Ya existe un usuario con ese email');
    throw error;
  }
}
