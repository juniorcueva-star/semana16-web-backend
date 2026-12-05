import { HORARIOS } from '../config/horarios.js';

const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: HORARIOS.zonaHoraria,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// Fecha y minuto del día actuales en Perú, sin importar la zona horaria del servidor.
export function ahoraEnLima(instante = new Date()) {
  const p = Object.fromEntries(formato.formatToParts(instante).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

// Un bloque ya pasó cuando terminó: el que está en curso todavía se puede usar.
export function yaPaso(fecha, fin, ahora = ahoraEnLima()) {
  if (fecha !== ahora.fecha) return fecha < ahora.fecha;
  return fin <= ahora.minutos;
}

// En qué momento está una reserva (mismas palabras que se ven en la web).
export function situacion({ estado, fecha, inicio, fin }, ahora = ahoraEnLima()) {
  if (estado === 'CANCELADA') return 'Cancelada';
  if (yaPaso(fecha, fin, ahora)) return 'Completada';
  if (fecha === ahora.fecha && inicio <= ahora.minutos) return 'En proceso';
  return 'Aún no empieza';
}

// La columna "fecha" es DATE: Prisma la maneja como medianoche UTC.
export const aFechaDb = (fecha) => new Date(`${fecha}T00:00:00.000Z`);
export const deFechaDb = (valor) => valor.toISOString().slice(0, 10);

const dos = (n) => String(n).padStart(2, '0');
export const aTextoHora = (minutos) => `${dos(Math.floor(minutos / 60))}:${dos(minutos % 60)}`;
export const aMinutos = (texto) => {
  const [horas, minutos] = texto.split(':').map(Number);
  return horas * 60 + minutos;
};
