import { z } from 'zod';
import { CARRERAS, ciclosDe } from '../config/carreras.js';
import { celular, dni, email, nombrePersona, password } from './comunes.js';

const carrera = z.enum(
  CARRERAS.map((c) => c.nombre),
  'Elige una carrera de la lista',
);

const datosAlumno = {
  nombres: nombrePersona,
  apellidos: nombrePersona,
  celular,
  carrera,
  ciclo: z.number('Elige tu ciclo').int().min(1, 'Elige tu ciclo'),
};

// El ciclo no puede pasar de los que tiene la carrera.
const cicloValido = [
  (d) => d.ciclo <= ciclosDe(d.carrera),
  { path: ['ciclo'], message: 'Esa carrera no tiene ese ciclo' },
];

export const registro = z
  .strictObject({
    ...datosAlumno,
    dni,
    email,
    password,
    // El contenido de la imagen se revisa en utils/foto.js
    fotoDni: z.string().min(1, 'Sube la foto de tu DNI').max(1_000_000),
  })
  .refine(...cicloValido);

export const alumnoNuevo = z.strictObject(datosAlumno).refine(...cicloValido);

export const busqueda = z.strictObject({ dni });
