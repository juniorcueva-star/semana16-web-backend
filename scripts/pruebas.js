// npm test  ->  levanta una base temporal, aplica las migraciones y corre las pruebas.
// Nunca usa la base de .env: las pruebas borran datos.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { iniciarPostgres } from './postgres-local.js';

const carpeta = mkdtempSync(join(tmpdir(), 'canchas-pg-'));
const db = await iniciarPostgres({
  carpeta: join(carpeta, 'datos'),
  puerto: 5439,
  base: 'canchas_test',
  persistente: false,
});

const entorno = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: db.url,
  JWT_SECRET: 'secreto-solo-para-pruebas-0123456789abcdef',
  JWT_EXPIRES_IN: '1h',
  FRONTEND_URL: 'http://localhost:3000',
  LOG_DIR: join(carpeta, 'logs'),
};

const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
const ejecutar = (args) => spawnSync(process.execPath, args, { stdio: 'inherit', env: entorno }).status;

let codigo = 1;
try {
  codigo = ejecutar([prismaCli, 'migrate', 'deploy']);
  if (codigo === 0) codigo = ejecutar(['--test', '--test-concurrency=1']);
} finally {
  await db.detener();
  rmSync(carpeta, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

process.exit(codigo ?? 1);
