import { z } from 'zod';
import { fecha } from './comunes.js';

export const consultaRango = z
  .strictObject({
    desde: fecha.optional(),
    hasta: fecha.optional(),
  })
  .refine((q) => !q.desde || !q.hasta || q.desde <= q.hasta, 'desde no puede ser posterior a hasta');
