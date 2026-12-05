import { HORARIOS } from '../config/horarios.js';

const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: HORARIOS.zonaHoraria,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

// Fecha y hora actuales en Peru, sin importar la zona horaria del servidor.
export function ahoraEnLima(instante = new Date()) {
  const partes = Object.fromEntries(formato.formatToParts(instante).map((p) => [p.type, p.value]));
  return { fecha: `${partes.year}-${partes.month}-${partes.day}`, hora: Number(partes.hour) };
}

// Un bloque ya paso cuando termino: el que esta en curso todavia se puede reservar.
export function bloquePasado(fecha, horaInicio, ahora = ahoraEnLima()) {
  if (fecha !== ahora.fecha) return fecha < ahora.fecha;
  return horaInicio + 1 <= ahora.hora;
}

// La columna "fecha" es DATE: Prisma la maneja como medianoche UTC.
export const aFechaDb = (fecha) => new Date(`${fecha}T00:00:00.000Z`);
export const deFechaDb = (valor) => valor.toISOString().slice(0, 10);

export const aTextoHora = (hora) => `${String(hora).padStart(2, '0')}:00`;
