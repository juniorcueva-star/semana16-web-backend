# Reserva de canchas deportivas - Backend

API REST para reservar 3 canchas sintéticas (Fútbol 1, Fútbol 2 y Básquet).
El frontend está en [semana16-web-frontend](https://github.com/juniorcueva-star/semana16-web-frontend).

**Tecnologías:** Node.js, Express 5, PostgreSQL (Neon), Prisma 7, zod, JWT, bcrypt, helmet, cors y
express-rate-limit.

Documentación: [diagrama entidad relación](docs/ER.md), [arquitectura](docs/ARQUITECTURA.md) y
[guía de exposición](docs/EXPOSICION.md).

## Instalación

Requiere Node.js 22.12 o superior.

```bash
npm install
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
```

Completa `.env`. Para la base de datos hay dos opciones:

- **Neon:** copia la cadena de conexión directa (sin "pooling") en `DATABASE_URL`.
- **Local, sin cuentas:** deja abierta otra terminal con `npm run db:local` y usa la URL que imprime.

Luego crea las tablas, el administrador y las canchas, y arranca:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Comprobar: http://localhost:4000/api/health

## Comandos

| Comando | Qué hace |
|---------|----------|
| `npm run dev` | servidor que se reinicia al guardar |
| `npm start` | servidor de producción |
| `npm test` | pruebas sobre una base temporal (no toca la de `.env`) |
| `npm run db:local` | PostgreSQL local para desarrollo |
| `npm run db:migrate` | aplica las migraciones |
| `npm run db:seed` | crea el admin y las 3 canchas (se puede repetir) |

## Variables de entorno

| Variable | Descripción |
|----------|-------------|
| `DATABASE_URL` | conexión a PostgreSQL |
| `JWT_SECRET` | clave para firmar tokens, mínimo 32 caracteres |
| `JWT_EXPIRES_IN` | duración de la sesión (por defecto `8h`) |
| `FRONTEND_URL` | único origen permitido por CORS |
| `PORT` | puerto (por defecto 4000) |
| `LOG_DIR` | carpeta del log (por defecto `logs`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | administrador inicial que crea el seed |

## API

Las rutas protegidas necesitan la cabecera `Authorization: Bearer <token>`.

| Método | Ruta | Acceso |
|--------|------|--------|
| GET | `/api/health` | público |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/me` | autenticado |
| GET | `/api/courts` | público |
| GET | `/api/courts/:id/availability?fecha=YYYY-MM-DD` | público |
| PUT | `/api/courts/:id` | ADMIN |
| POST | `/api/reservations` | ENCARGADO, ADMIN |
| GET | `/api/reservations?fecha=&courtId=` | ENCARGADO, ADMIN |
| PATCH | `/api/reservations/:id/cancel` | ENCARGADO, ADMIN |
| PATCH | `/api/reservations/:id/return-ball` | ENCARGADO, ADMIN |
| POST | `/api/users` | ADMIN |
| GET | `/api/admin/stats?desde=&hasta=` | ADMIN |
| GET | `/api/admin/report.csv?desde=&hasta=` | ADMIN |

Sin `fecha`, el listado de reservas muestra las de hoy. `desde` y `hasta` son opcionales.

### Cuerpos de las peticiones

```jsonc
// POST /api/auth/login  ->  { token, usuario }
{ "email": "admin@example.com", "password": "..." }

// POST /api/reservations
{
  "courtId": 1,
  "fecha": "2026-12-07",
  "horaInicio": 9,
  "nombres": "Ana María",
  "apellidos": "Peña Ruiz",
  "dni": "01234567",
  "balonPrestado": true
}

// POST /api/users  (siempre crea un ENCARGADO)
{ "nombres": "Luis Soto", "email": "luis@example.com", "password": "..." }

// PUT /api/courts/:id  (al menos un campo)
{ "nombre": "Fútbol 1", "deporte": "FUTBOL", "activa": false }
```

### Disponibilidad

```json
{
  "cancha": { "id": 1, "nombre": "Fútbol 1", "deporte": "FUTBOL", "activa": true },
  "fecha": "2026-12-07",
  "bloques": [{ "inicio": "08:00", "fin": "09:00", "estado": "LIBRE" }]
}
```

Estados: `LIBRE`, `RESERVADA`, `ALMUERZO` o `PASADA`. Si la cancha está desactivada,
`cancha.activa` es `false`.

### Errores

Responden `{ "error": "...", "detalles": [...] }` con 400 (datos inválidos), 401 (sin sesión),
403 (sin permiso), 404, 409 (conflicto) o 429 (demasiados intentos).

## Reglas

- Bloques de 1 hora, de 08:00 a 12:00 y de 13:00 a 18:00 (hora de Lima). Se definen en
  `src/config/horarios.js`.
- Una cancha no puede tener dos reservas en el mismo bloque, y un alumno solo una por día
  (índices únicos en la base).
- No se reservan bloques terminados ni canchas desactivadas.
- Cancelar no borra: libera el horario.
- La devolución del balón solo se marca si fue prestado.

## Seguridad

Validación estricta en el servidor, contraseñas con bcrypt, JWT con expiración y roles, límite de
intentos de login, helmet, CORS restringido, body de máximo 10 KB, errores sin detalles internos y
logs sin DNI ni contraseñas. Los endpoints públicos no devuelven datos personales.

## Despliegue en Render

1. En Neon, crea el proyecto y copia la cadena de conexión directa.
2. En Render: **New > Blueprint** y elige este repositorio (usa `render.yaml`).
3. Completa `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `FRONTEND_URL` (la URL de Vercel;
   mientras no exista, `http://localhost:3000`).
4. Al terminar, abre `https://<tu-servicio>.onrender.com/api/health`.

La compilación aplica las migraciones y el seed. En el plan gratuito el servicio se duerme por
inactividad (la primera petición tarda) y el archivo de log se borra en cada despliegue; las mismas
líneas quedan en la pestaña **Logs** de Render.

## Estructura

```
prisma/       schema, migraciones y seed
scripts/      base local y ejecución de pruebas
src/
  config/       entorno, cliente Prisma y horarios
  routes/       rutas de la API
  controllers/  peticion y respuesta
  services/     reglas del negocio
  middlewares/  sesión, roles, validación, límites, registro y errores
  validators/   esquemas zod
  utils/        fechas, log y errores
  app.js        aplicación Express
  server.js     arranque del servidor
tests/        pruebas con node:test
logs/         app.log (ignorado en git)
```
