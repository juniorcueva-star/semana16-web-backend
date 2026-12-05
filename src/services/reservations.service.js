import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { esDuplicado, indiceDuplicado } from '../utils/erroresDb.js';
import { aFechaDb, ahoraEnLima, aTextoHora, bloquePasado, deFechaDb } from '../utils/fechas.js';

// Relaciones que ve el personal (nunca el publico).
export const incluirDetalle = {
  court: { select: { id: true, nombre: true, deporte: true } },
  student: { select: { dni: true, nombres: true, apellidos: true } },
  creadoPor: { select: { id: true, nombres: true } },
};

export const aRespuesta = (r) => ({
  id: r.id,
  fecha: deFechaDb(r.fecha),
  horaInicio: r.horaInicio,
  inicio: aTextoHora(r.horaInicio),
  fin: aTextoHora(r.horaInicio + 1),
  estado: r.estado,
  balonPrestado: r.balonPrestado,
  balonDevueltoEn: r.balonDevueltoEn,
  createdAt: r.createdAt,
  cancha: r.court,
  alumno: r.student,
  registradaPor: r.creadoPor,
});

const HORARIO_OCUPADO = 'Ese horario ya esta reservado';
const ALUMNO_CON_RESERVA = 'El alumno ya tiene una reserva ese dia';

export async function crearReserva(datos, creadoPorId) {
  const { courtId, horaInicio, dni, nombres, apellidos, balonPrestado } = datos;
  const fecha = aFechaDb(datos.fecha);

  if (bloquePasado(datos.fecha, horaInicio, ahoraEnLima())) {
    throw new AppError(400, 'No se puede reservar un horario pasado');
  }

  const cancha = await prisma.court.findUnique({ where: { id: courtId } });
  if (!cancha) throw new AppError(404, 'Cancha no encontrada');
  if (!cancha.activa) throw new AppError(409, 'La cancha esta desactivada');

  try {
    const { id } = await prisma.$transaction(async (tx) => {
      // El DNI identifica al alumno; si ya existe, se guardan sus nombres mas recientes.
      const alumno = await tx.student.upsert({
        where: { dni },
        update: { nombres, apellidos },
        create: { dni, nombres, apellidos },
      });

      const previa = await tx.reservation.findFirst({
        where: { studentId: alumno.id, fecha, estado: 'CONFIRMADA' },
        select: { id: true },
      });
      if (previa) throw new AppError(409, ALUMNO_CON_RESERVA);

      // No se consulta antes si el horario esta libre: lo decide el indice unico,
      // que funciona aunque lleguen dos peticiones al mismo tiempo.
      return tx.reservation.create({
        data: { courtId, studentId: alumno.id, creadoPorId, fecha, horaInicio, balonPrestado },
        select: { id: true },
      });
    });

    // Las relaciones se leen fuera de la transaccion (dentro, pg lanza consultas en paralelo).
    const reserva = await prisma.reservation.findUnique({ where: { id }, include: incluirDetalle });
    return aRespuesta(reserva);
  } catch (error) {
    if (!esDuplicado(error)) throw error;
    const indice = indiceDuplicado(error);
    if (indice === 'Reservation_alumno_dia_confirmado_key') throw new AppError(409, ALUMNO_CON_RESERVA);
    if (indice === 'Reservation_bloque_confirmado_key') throw new AppError(409, HORARIO_OCUPADO);
    throw new AppError(409, 'La reserva choco con otra. Intenta de nuevo');
  }
}

export async function listarReservas({ fecha = ahoraEnLima().fecha, courtId }) {
  const reservas = await prisma.reservation.findMany({
    where: { fecha: aFechaDb(fecha), courtId },
    include: incluirDetalle,
    orderBy: [{ horaInicio: 'asc' }, { courtId: 'asc' }, { id: 'asc' }],
  });
  return reservas.map(aRespuesta);
}

// Aplica el cambio solo si la reserva sigue cumpliendo la condicion (una sola operacion).
async function cambiarReserva(id, condicion, cambios, motivoRechazo) {
  const { count } = await prisma.reservation.updateMany({
    where: { id, ...condicion },
    data: cambios,
  });
  const reserva = await prisma.reservation.findUnique({ where: { id }, include: incluirDetalle });

  if (!reserva) throw new AppError(404, 'Reserva no encontrada');
  if (count === 0) throw new AppError(409, motivoRechazo(reserva));

  return aRespuesta(reserva);
}

// Cancelar no borra: cambia el estado y el horario queda libre.
export const cancelarReserva = (id) =>
  cambiarReserva(
    id,
    { estado: 'CONFIRMADA' },
    { estado: 'CANCELADA' },
    () => 'La reserva ya estaba cancelada',
  );

export const devolverBalon = (id) =>
  cambiarReserva(
    id,
    { balonPrestado: true, balonDevueltoEn: null },
    { balonDevueltoEn: new Date() },
    (r) => (r.balonPrestado ? 'El balon ya fue devuelto' : 'En esta reserva no se presto balon'),
  );
