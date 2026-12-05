// Crea el administrador inicial y las 3 canchas. Se puede ejecutar varias veces.
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { email, password } from '../src/validators/comunes.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const datos = z
  .object({ DATABASE_URL: z.string().min(1), ADMIN_EMAIL: email, ADMIN_PASSWORD: password })
  .safeParse(process.env);

if (!datos.success) {
  console.error('Faltan variables para el seed:');
  console.error(z.prettifyError(datos.error));
  process.exit(1);
}

const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = datos.data;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

const CANCHAS = [
  { nombre: 'Fútbol 1', deporte: 'FUTBOL' },
  { nombre: 'Fútbol 2', deporte: 'FUTBOL' },
  { nombre: 'Básquet', deporte: 'BASQUET' },
];

try {
  // Si el administrador ya existe no se toca (conserva su clave).
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {},
    create: {
      nombres: 'Administrador',
      email: ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      rol: 'ADMIN',
    },
  });

  // Solo la primera vez, para no deshacer los cambios que haga el admin.
  if ((await prisma.court.count()) === 0) {
    await prisma.court.createMany({ data: CANCHAS });
  }

  console.log('Seed completado: administrador y canchas listos.');
} finally {
  await prisma.$disconnect();
}
