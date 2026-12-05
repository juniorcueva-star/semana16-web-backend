import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const opciones = {
  windowMs: 15 * 60 * 1000,
  skipSuccessfulRequests: true, // solo cuentan los intentos fallidos
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera 15 minutos' },
};

const ip = (req) => ipKeyGenerator(req.ip);

export const limiteLogin = [
  // Frena que se prueben muchas cuentas desde un mismo lugar.
  rateLimit({ ...opciones, limit: 300, keyGenerator: ip }),
  // Frena que se prueben muchas claves en una misma cuenta.
  rateLimit({
    ...opciones,
    limit: 10,
    keyGenerator: (req) => `${ip(req)}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
  }),
];

// Registros por IP (muchos alumnos pueden llegar desde la misma).
export const limiteRegistro = rateLimit({
  ...opciones,
  skipSuccessfulRequests: false,
  limit: 200,
  keyGenerator: ip,
});
