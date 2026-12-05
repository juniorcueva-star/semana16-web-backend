import { BLOQUES_DEL_DIA } from '../config/horarios.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { esDuplicado } from '../utils/erroresDb.js';
import { aFechaDb, ahoraEnLima, aTextoHora, bloquePasado } from '../utils/fechas.js';

export const listarCanchas = () => prisma.court.findMany({ orderBy: { id: 'asc' } });

export async function actualizarCancha(id, cambios) {
  try {
    const { count } = await prisma.court.updateMany({ where: { id }, data: cambios });
    if (count === 0) throw new AppError(404, 'Cancha no encontrada');
  } catch (error) {
    if (esDuplicado(error)) throw new AppError(409, 'Ya existe una cancha con ese nombre');
    throw error;
  }
  return prisma.court.findUnique({ where: { id } });
}

// Endpoint publico: solo se consulta la hora, nunca datos del alumno.
export async function disponibilidad(courtId, fecha) {
  const cancha = await prisma.court.findUnique({ where: { id: courtId } });
  if (!cancha) throw new AppError(404, 'Cancha no encontrada');

  const reservas = await prisma.reservation.findMany({
    where: { courtId, fecha: aFechaDb(fecha), estado: 'CONFIRMADA' },
    select: { horaInicio: true },
  });
  const ocupadas = new Set(reservas.map((r) => r.horaInicio));
  const ahora = ahoraEnLima();

  const bloques = BLOQUES_DEL_DIA.map(({ hora, almuerzo }) => {
    let estado = 'LIBRE';
    if (almuerzo) estado = 'ALMUERZO';
    else if (bloquePasado(fecha, hora, ahora)) estado = 'PASADA';
    else if (ocupadas.has(hora)) estado = 'RESERVADA';

    return { inicio: aTextoHora(hora), fin: aTextoHora(hora + 1), estado };
  });

  return { cancha, fecha, bloques };
}
