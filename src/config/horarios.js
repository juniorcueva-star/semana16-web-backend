// Unico lugar donde se definen los horarios de atencion.
export const HORARIOS = Object.freeze({
  zonaHoraria: 'America/Lima',
  manana: { inicio: 8, fin: 12 },
  almuerzo: { inicio: 12, fin: 13 },
  tarde: { inicio: 13, fin: 18 },
});

const rango = (inicio, fin) => Array.from({ length: fin - inicio }, (_, i) => inicio + i);

// Horas en las que puede empezar una reserva de 1 hora.
export const HORAS_VALIDAS = Object.freeze([
  ...rango(HORARIOS.manana.inicio, HORARIOS.manana.fin),
  ...rango(HORARIOS.tarde.inicio, HORARIOS.tarde.fin),
]);

// Todos los bloques del dia, incluido el almuerzo (cerrado).
export const BLOQUES_DEL_DIA = Object.freeze(
  rango(HORARIOS.manana.inicio, HORARIOS.tarde.fin).map((hora) => ({
    hora,
    almuerzo: hora >= HORARIOS.almuerzo.inicio && hora < HORARIOS.almuerzo.fin,
  })),
);
