import { z } from 'zod';
import { HORAS_VALIDAS } from '../config/horarios.js';
import { dni, fecha, id, idTexto, nombrePersona } from './comunes.js';

export const crearReserva = z.strictObject({
  courtId: id,
  fecha,
  horaInicio: z
    .number()
    .int()
    .refine((h) => HORAS_VALIDAS.includes(h), `Hora invalida. Permitidas: ${HORAS_VALIDAS.join(', ')}`),
  nombres: nombrePersona,
  apellidos: nombrePersona,
  dni,
  balonPrestado: z.boolean().default(false),
});

export const consultaReservas = z.strictObject({
  fecha: fecha.optional(),
  courtId: idTexto.optional(),
});
