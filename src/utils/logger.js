// Log en consola y en archivo (logs/app.log) usando un stream de escritura.
// Regla: aqui nunca se escriben bodies, contrasenas ni DNI.
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { env } from '../config/env.js';

mkdirSync(env.LOG_DIR, { recursive: true });

const archivo = createWriteStream(join(env.LOG_DIR, 'app.log'), { flags: 'a' });
// Si el disco falla, la API sigue funcionando.
archivo.on('error', () => {});

function escribir(nivel, mensaje) {
  const linea = `${new Date().toISOString()} ${nivel} ${mensaje}`;
  archivo.write(`${linea}\n`);
  if (env.NODE_ENV !== 'test') console.log(linea);
}

export const logger = {
  info: (mensaje) => escribir('INFO', mensaje),
  error: (mensaje) => escribir('ERROR', mensaje),
};
