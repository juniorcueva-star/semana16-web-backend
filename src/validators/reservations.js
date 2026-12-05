import { z } from 'zod';
import { DURACIONES } from '../config/horarios.js';
import { alumnoNuevo } from './alumnos.js';
import { dni, fecha, hora, id, idTexto } from './comunes.js';

const turno = {
  courtId: id,
  fecha,
  inicio: hora,
  duracion: z
    .number()
    .refine((d) => DURACIONES.includes(d), `Duración permitida: ${DURACIONES.join(', ')} minutos`),
};

// El alumno reserva para sí mismo: su identidad sale del token, no del body.
export const reservaPropia = z.strictObject(turno);

// El encargado reserva con el DNI; "alumno" solo hace falta si no está registrado.
export const reservaPorPersonal = z.strictObject({ ...turno, dni, alumno: alumnoNuevo.optional() });

export const consultaReservas = z
  .strictObject({
    fecha: fecha.optional(),
    desde: fecha.optional(),
    hasta: fecha.optional(),
    courtId: idTexto.optional(),
  })
  .refine((q) => !q.desde || !q.hasta || q.desde <= q.hasta, 'desde no puede ser posterior a hasta');

export const balon = z
  .strictObject({ entregado: z.boolean().optional(), devuelto: z.boolean().optional() })
  .refine(
    (d) => (d.entregado === undefined) !== (d.devuelto === undefined),
    'Envía "entregado" o "devuelto"',
  );
