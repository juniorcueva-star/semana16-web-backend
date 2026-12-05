// Único lugar donde se definen los horarios. Las horas van en minutos desde medianoche.
export const HORARIOS = Object.freeze({
  zonaHoraria: 'America/Lima',
  manana: { inicio: 8 * 60, fin: 12 * 60 },
  almuerzo: { inicio: 12 * 60, fin: 13 * 60 },
  tarde: { inicio: 13 * 60, fin: 18 * 60 },
});

// La cancha se reparte en bloques de media hora.
export const PASO = 30;

// Cuánto puede durar una reserva (máximo 2 horas).
export const DURACIONES = Object.freeze([30, 60, 90, 120]);

const rango = (inicio, fin) =>
  Array.from({ length: (fin - inicio) / PASO }, (_, i) => inicio + i * PASO);

// Todos los bloques del día; el almuerzo aparece cerrado.
export const BLOQUES_DEL_DIA = Object.freeze(
  rango(HORARIOS.manana.inicio, HORARIOS.tarde.fin).map((inicio) => ({
    inicio,
    almuerzo: inicio >= HORARIOS.almuerzo.inicio && inicio < HORARIOS.almuerzo.fin,
  })),
);

// Una reserva debe caber entera en la mañana o en la tarde.
export const dentroDeUnTurno = (inicio, fin) =>
  [HORARIOS.manana, HORARIOS.tarde].some((t) => inicio >= t.inicio && fin <= t.fin);
