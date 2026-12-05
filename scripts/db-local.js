// npm run db:local  ->  base de datos de desarrollo (Ctrl+C para detenerla).
import { iniciarPostgres } from './postgres-local.js';

const db = await iniciarPostgres({
  carpeta: '.pgdata',
  puerto: 5433,
  base: 'canchas',
  persistente: true,
});

console.log('PostgreSQL local listo. Pon esto en tu .env:');
console.log(`DATABASE_URL=${db.url}`);

for (const senal of ['SIGINT', 'SIGTERM']) {
  process.once(senal, async () => {
    await db.detener();
    process.exit(0);
  });
}
setInterval(() => {}, 60_000);
