import { z } from 'zod';
import { email, nombrePersona, password } from './comunes.js';

// El rol no se recibe: por la API solo se crean encargados.
export const crearUsuario = z.strictObject({
  nombres: nombrePersona,
  email,
  password,
});
