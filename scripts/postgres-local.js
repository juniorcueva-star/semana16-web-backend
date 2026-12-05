// PostgreSQL local descargado por npm: no requiere Docker ni cuenta en Neon.
import { existsSync } from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';

export async function iniciarPostgres({ carpeta, puerto, base, persistente }) {
  const postgres = new EmbeddedPostgres({
    databaseDir: carpeta,
    port: puerto,
    user: 'postgres',
    password: 'postgres', // solo sirve en esta computadora
    persistent: persistente,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
    onError: () => {},
  });

  const nuevo = !existsSync(`${carpeta}/PG_VERSION`);
  if (nuevo) await postgres.initialise();
  await postgres.start();
  if (nuevo) await postgres.createDatabase(base);

  return {
    url: `postgresql://postgres:postgres@127.0.0.1:${puerto}/${base}`,
    detener: () => postgres.stop(),
  };
}
