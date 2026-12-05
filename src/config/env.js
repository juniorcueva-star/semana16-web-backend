import { z } from 'zod';

// Valida las variables de entorno al arrancar: si algo falta, el servidor no inicia.
// Cada fase agrega aqui las variables que empieza a usar.
const esquema = z.object({
  PORT: z.coerce.number().int().min(0).max(65535).default(4000),
  FRONTEND_URL: z.url().default('http://localhost:3000'),
});

const resultado = esquema.safeParse(process.env);

if (!resultado.success) {
  console.error('Variables de entorno invalidas:');
  console.error(z.prettifyError(resultado.error));
  process.exit(1);
}

export const env = resultado.data;
