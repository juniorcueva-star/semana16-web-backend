import { z } from 'zod';

// Letras del espanol, espacios, apostrofe y guion. Debe empezar con una letra.
const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
const REGEX_NOMBRE = new RegExp(`^[${LETRAS}][${LETRAS}' -]*$`);

// Quita espacios sobrantes y unifica el apostrofe que escriben los celulares.
const limpiar = (texto) => texto.normalize('NFC').replaceAll('’', "'").trim().replace(/\s+/g, ' ');

export const nombrePersona = z
  .string()
  .max(100)
  .transform(limpiar)
  .pipe(
    z
      .string()
      .min(2, 'Debe tener al menos 2 caracteres')
      .max(50, 'Debe tener como maximo 50 caracteres')
      .regex(REGEX_NOMBRE, 'Solo letras, espacios, apostrofe y guion'),
  );

export const dni = z.string().regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 digitos');

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Email invalido').max(254));

// bcrypt solo usa los primeros 72 bytes: no se aceptan claves mas largas.
export const password = z
  .string()
  .min(8, 'La contrasena debe tener al menos 8 caracteres')
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'La contrasena es demasiado larga')
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), 'La contrasena debe tener letras y numeros');

// Fecha YYYY-MM-DD que exista de verdad (rechaza, por ejemplo, 2026-02-30).
export const fecha = z.iso.date('La fecha debe ser valida y tener formato YYYY-MM-DD');

const MAX_ID = 2_147_483_647;

export const id = z.number().int().positive().max(MAX_ID);

// Para ids que llegan como texto en la URL.
export const idTexto = z
  .string()
  .regex(/^[1-9]\d{0,9}$/, 'Id invalido')
  .transform(Number)
  .pipe(id);

export const paramsId = z.strictObject({ id: idTexto });

export const sinCampos = z.strictObject({});


export const celular = z.string().regex(/^9\d{8}$/, 'El celular tiene 9 dígitos y empieza con 9');

// Hora "HH:MM" en punto o y media.
export const hora = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, 'La hora debe ser en punto o y media');
