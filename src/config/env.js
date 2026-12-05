import { z } from 'zod';

// Valida las variables de entorno al arrancar: si algo falta, el servidor no inicia.
const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(4000),
  // Origen permitido por CORS (sin barra final).
  FRONTEND_URL: z
    .url()
    .default('http://localhost:3000')
    .transform((url) => new URL(url).origin),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  LOG_DIR: z.string().min(1).default('logs'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'Usa un numero seguido de s, m, h o d. Ejemplo: 8h')
    .default('8h'),
});

const resultado = esquema.safeParse(process.env);

if (!resultado.success) {
  console.error('Variables de entorno invalidas:');
  console.error(z.prettifyError(resultado.error));
  process.exit(1);
}

export const env = resultado.data;
