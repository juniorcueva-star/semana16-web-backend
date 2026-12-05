import { z } from 'zod';
import { fecha } from './comunes.js';

export const editarCancha = z
  .strictObject({
    nombre: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[\p{L}\p{N} .'-]+$/u, 'El nombre tiene caracteres no permitidos')
      .optional(),
    deporte: z.enum(['FUTBOL', 'BASQUET']).optional(),
    activa: z.boolean().optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, 'Envia al menos un campo para actualizar');

export const consultaDisponibilidad = z.strictObject({ fecha });
