import { dentroDeUnTurno, PASO } from '../config/horarios.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { esDuplicado } from '../utils/erroresDb.js';
import {
  aFechaDb,
  ahoraEnLima,
  aMinutos,
  aTextoHora,
  deFechaDb,
  yaPaso,
} from '../utils/fechas.js';

// Relaciones que ven el personal y el dueño de la reserva (nunca el público).
export const incluirDetalle = {
  court: { select: { id: true, nombre: true, deporte: true } },
  student: {
    select: {
      id: true,
      dni: true,
      nombres: true,
      apellidos: true,
      celular: true,
      carrera: true,
      ciclo: true,
      foto: { select: { studentId: true } },
    },
  },
  creadoPor: { select: { id: true, nombres: true } },
};

const aAlumno = ({ foto, ...datos }) => ({ ...datos, tieneFoto: Boolean(foto) });

export const aRespuesta = (r) => ({
  id: r.id,
  fecha: deFechaDb(r.fecha),
  inicio: aTextoHora(r.inicioMin),
  fin: aTextoHora(r.finMin),
  duracion: r.finMin - r.inicioMin,
  estado: r.estado,
  balonEntregadoEn: r.balonEntregadoEn,
  balonDevueltoEn: r.balonDevueltoEn,
  createdAt: r.createdAt,
  cancha: r.court,
  alumno: aAlumno(r.student),
  registradaPor: r.creadoPor?.nombres ?? 'El alumno',
});

const HORARIO_OCUPADO = 'Ese horario ya está reservado';
const UNA_POR_DIA = 'Ya hay una reserva de este alumno para ese día';
const MISMA_CARRERA =
  'No se puede: el turno de al lado es de un alumno de la misma carrera y ciclo. Elige otra hora';

const detalle = (id) => prisma.reservation.findUnique({ where: { id }, include: incluirDetalle });

// El alumno ya está identificado (studentId) o llega por DNI desde el encargado.
async function resolverAlumno(tx, { studentId, dni, alumno }) {
  if (studentId) return tx.student.findUnique({ where: { id: studentId } });

  const registrado = await tx.student.findUnique({ where: { dni } });
  if (registrado?.carrera) return registrado;
  if (!alumno) {
    throw new AppError(400, 'Ese DNI no está registrado: completa los datos del alumno');
  }
  return tx.student.upsert({ where: { dni }, create: { dni, ...alumno }, update: alumno });
}

// Regla: no dos turnos seguidos de la misma carrera y ciclo en una cancha.
async function revisarVecinos(tx, { courtId, fecha, inicioMin, finMin }, alumno) {
  const vecina = await tx.reservation.findFirst({
    where: {
      courtId,
      fecha,
      estado: 'CONFIRMADA',
      OR: [{ finMin: inicioMin }, { inicioMin: finMin }],
      student: { carrera: alumno.carrera, ciclo: alumno.ciclo },
    },
    select: { id: true },
  });
  if (vecina) throw new AppError(409, MISMA_CARRERA);
}

export async function crearReserva(datos, creadoPorId = null) {
  const { courtId, duracion } = datos;
  const inicioMin = aMinutos(datos.inicio);
  const finMin = inicioMin + duracion;
  const fecha = aFechaDb(datos.fecha);

  if (!dentroDeUnTurno(inicioMin, finMin)) {
    throw new AppError(400, 'Ese turno queda fuera del horario de atención');
  }
  // Se puede entrar a la media hora que está en curso, pero no a una que terminó.
  if (yaPaso(datos.fecha, inicioMin + PASO, ahoraEnLima())) {
    throw new AppError(400, 'No se puede reservar una hora que ya pasó');
  }

  const cancha = await prisma.court.findUnique({ where: { id: courtId } });
  if (!cancha) throw new AppError(404, 'Cancha no encontrada');
  if (!cancha.activa) throw new AppError(409, 'La cancha está desactivada');

  try {
    const { id } = await prisma.$transaction(async (tx) => {
      // Las reservas de una cancha y un día entran de una en una: así las reglas
      // de abajo se cumplen aunque lleguen peticiones al mismo tiempo.
      const dia = fecha.getTime() / 86_400_000;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${courtId}::int, ${dia}::int)`;

      const alumno = await resolverAlumno(tx, datos);

      const previa = await tx.reservation.findFirst({
        where: { studentId: alumno.id, fecha, estado: 'CONFIRMADA' },
        select: { id: true },
      });
      if (previa) throw new AppError(409, UNA_POR_DIA);

      const cruce = await tx.reservation.findFirst({
        where: {
          courtId,
          fecha,
          estado: 'CONFIRMADA',
          inicioMin: { lt: finMin },
          finMin: { gt: inicioMin },
        },
        select: { id: true },
      });
      if (cruce) throw new AppError(409, HORARIO_OCUPADO);

      await revisarVecinos(tx, { courtId, fecha, inicioMin, finMin }, alumno);

      return tx.reservation.create({
        data: { courtId, studentId: alumno.id, creadoPorId, fecha, inicioMin, finMin },
        select: { id: true },
      });
    });

    // Las relaciones se leen fuera de la transacción (dentro, pg lanza consultas en paralelo).
    return aRespuesta(await detalle(id));
  } catch (error) {
    // El mismo alumno reservando a la vez en dos canchas lo frena el índice único.
    if (esDuplicado(error)) throw new AppError(409, UNA_POR_DIA);
    throw error;
  }
}

// Sin filtros devuelve las de hoy; con desde/hasta, el historial.
export async function listarReservas({ fecha, desde, hasta, courtId }) {
  const rango =
    desde || hasta
      ? { gte: desde && aFechaDb(desde), lte: hasta && aFechaDb(hasta) }
      : aFechaDb(fecha ?? ahoraEnLima().fecha);

  const reservas = await prisma.reservation.findMany({
    where: { fecha: rango, courtId },
    include: incluirDetalle,
    orderBy: [{ fecha: 'desc' }, { inicioMin: 'asc' }, { courtId: 'asc' }, { id: 'asc' }],
    take: 500,
  });
  return reservas.map(aRespuesta);
}

export async function reservasDelAlumno(studentId) {
  const reservas = await prisma.reservation.findMany({
    where: { studentId },
    include: incluirDetalle,
    orderBy: [{ fecha: 'desc' }, { inicioMin: 'desc' }],
    take: 500,
  });
  return reservas.map(aRespuesta);
}

// Cancelar no borra: cambia el estado y el horario queda libre.
export async function cancelarReserva(id) {
  const { count } = await prisma.reservation.updateMany({
    where: { id, estado: 'CONFIRMADA' },
    data: { estado: 'CANCELADA' },
  });
  const reserva = await detalle(id);
  if (!reserva) throw new AppError(404, 'Reserva no encontrada');
  if (count === 0) throw new AppError(409, 'La reserva ya estaba cancelada');
  return aRespuesta(reserva);
}

// El alumno solo cancela lo suyo y antes de que empiece.
export async function cancelarPropia(id, studentId) {
  const reserva = await prisma.reservation.findFirst({ where: { id, studentId } });
  if (!reserva) throw new AppError(404, 'Reserva no encontrada');

  const ahora = ahoraEnLima();
  const fecha = deFechaDb(reserva.fecha);
  const empezo = fecha < ahora.fecha || (fecha === ahora.fecha && reserva.inicioMin <= ahora.minutos);
  if (empezo || reserva.balonEntregadoEn) {
    throw new AppError(409, 'Ese turno ya empezó: habla con el encargado');
  }
  return cancelarReserva(id);
}

// Qué se exige y qué se guarda al marcar o desmarcar el balón.
function cambioDeBalon(reserva, { entregado, devuelto }) {
  if (entregado === true) {
    return {
      condicion: { estado: 'CONFIRMADA', balonEntregadoEn: null },
      cambios: { balonEntregadoEn: new Date() },
      motivo: reserva.estado === 'CANCELADA' ? 'La reserva está cancelada' : 'El balón ya se entregó',
    };
  }
  if (entregado === false) {
    return {
      condicion: { balonDevueltoEn: null },
      cambios: { balonEntregadoEn: null },
      motivo: 'Primero quita la marca de devolución',
    };
  }
  if (devuelto === true) {
    return {
      condicion: { balonEntregadoEn: { not: null }, balonDevueltoEn: null },
      cambios: { balonDevueltoEn: new Date() },
      motivo: reserva.balonEntregadoEn ? 'El balón ya fue devuelto' : 'Primero marca que se entregó',
    };
  }
  return { condicion: {}, cambios: { balonDevueltoEn: null }, motivo: 'No se pudo cambiar' };
}

export async function marcarBalon(id, marca) {
  const reserva = await prisma.reservation.findUnique({ where: { id } });
  if (!reserva) throw new AppError(404, 'Reserva no encontrada');
  if (marca.entregado && deFechaDb(reserva.fecha) > ahoraEnLima().fecha) {
    throw new AppError(409, 'Todavía no es el día de esa reserva');
  }

  // La condición va en el mismo update: dos clics a la vez no se pisan.
  const { condicion, cambios, motivo } = cambioDeBalon(reserva, marca);
  const { count } = await prisma.reservation.updateMany({
    where: { id, ...condicion },
    data: cambios,
  });
  if (count === 0) throw new AppError(409, motivo);
  return aRespuesta(await detalle(id));
}
