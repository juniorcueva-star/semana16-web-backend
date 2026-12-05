import { AppError } from './AppError.js';

export const MAX_FOTO = 700 * 1024;

const FIRMAS = {
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
};

// Recibe "data:image/jpeg;base64,..." y comprueba que de verdad sea esa imagen.
export function leerFoto(dataUrl) {
  const partes = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  const invalida = () => new AppError(400, 'La foto del DNI debe ser una imagen JPG o PNG');
  if (!partes) throw invalida();

  const [, mime, base64] = partes;
  const datos = Buffer.from(base64, 'base64');
  if (!FIRMAS[mime].every((byte, i) => datos[i] === byte)) throw invalida();
  if (datos.length > MAX_FOTO) throw new AppError(400, 'La foto del DNI es demasiado pesada');

  return { mime, datos };
}
