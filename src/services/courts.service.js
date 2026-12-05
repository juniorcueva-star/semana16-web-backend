import { BLOQUES_DEL_DIA, PASO } from '../config/horarios.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { esDuplicado } from '../utils/erroresDb.js';
import { aFechaDb, ahoraEnLima, aTextoHora, yaPaso } from '../utils/fechas.js';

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
    select: { inicioMin: true, finMin: true },
  });
  const ahora = ahoraEnLima();

  const bloques = BLOQUES_DEL_DIA.map(({ inicio, almuerzo }) => {
    const fin = inicio + PASO;
    let estado = 'LIBRE';
    if (almuerzo) estado = 'ALMUERZO';
    else if (yaPaso(fecha, fin, ahora)) estado = 'PASADA';
    else if (reservas.some((r) => r.inicioMin < fin && r.finMin > inicio)) estado = 'RESERVADA';

    return { inicio: aTextoHora(inicio), fin: aTextoHora(fin), estado };
  });

  return { cancha, fecha, bloques };
}
