# Reserva de canchas deportivas - Backend

API REST para reservar 3 canchas sintéticas (Grass A, Grass B y Básquet).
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
| `npm run db:demo` | agrega alumnos y reservas de ejemplo para exponer (ver abajo) |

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
| `DEMO_PASSWORD` | solo para `db:demo`: clave de los alumnos de ejemplo |

## Datos de ejemplo

La web no permite reservar en el pasado. Para que la demo muestre un historial, `npm run db:demo`
escribe en la base 12 alumnos inventados y sus reservas de los últimos 10 días, de hoy y de los dos
días siguientes. Necesita `db:seed` antes y `DEMO_PASSWORD` en `.env`. Solo agrega, nunca borra, y
conviene repetirlo el día de la exposición para que haya reservas de ese día. Los alumnos de ejemplo
ingresan con `nombre.apellido@tecsup.edu.pe` (por ejemplo `camila.soto@tecsup.edu.pe`). No lo uses en
una base con datos reales.

## API

Las rutas protegidas necesitan la cabecera `Authorization: Bearer <token>`.

| Método | Ruta | Acceso |
|--------|------|--------|
| GET | `/api/health` | público |
| GET | `/api/careers` | público |
| POST | `/api/auth/register` | público (solo crea alumnos) |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/me` | autenticado |
| GET | `/api/courts` | público |
| GET | `/api/courts/:id/availability?fecha=YYYY-MM-DD` | público |
| PUT | `/api/courts/:id` | ADMIN |
| GET | `/api/me` y `/api/me/photo` | ALUMNO (sus datos y su foto) |
| GET, POST | `/api/me/reservations` | ALUMNO (historial y nueva reserva) |
| PATCH | `/api/me/reservations/:id/cancel` | ALUMNO (solo lo suyo y antes de empezar) |
| POST | `/api/reservations` | ENCARGADO, ADMIN |
| GET | `/api/reservations?fecha=&desde=&hasta=&courtId=` | ENCARGADO, ADMIN |
| PATCH | `/api/reservations/:id/cancel` | ENCARGADO, ADMIN |
| PATCH | `/api/reservations/:id/ball` | ENCARGADO, ADMIN |
| POST | `/api/students/search` | ENCARGADO, ADMIN |
| GET | `/api/students/:id/photo` | ENCARGADO, ADMIN |
| GET | `/api/students/:id/history` | ENCARGADO, ADMIN |
| POST | `/api/users` | ADMIN |
| GET | `/api/admin/stats?desde=&hasta=` | ADMIN |
| GET | `/api/admin/report.csv?desde=&hasta=` | ADMIN |
| GET | `/api/admin/report.xlsx?desde=&hasta=` | ADMIN |

El reporte `.xlsx` trae una hoja de resumen y una hoja por cancha, ordenada por fecha y hora. El
`.csv` usa `;` como separador para que Excel en español lo abra en columnas.

Sin filtros, el listado de reservas muestra las de hoy. Con `desde` o `hasta` muestra el historial
(máximo 500).

### Cuerpos de las peticiones

```jsonc
// POST /api/auth/register  ->  { token, usuario }
{
  "nombres": "Juan Leonor",
  "apellidos": "Pérez Sigueñas",
  "dni": "01234567",
  "celular": "987654321",
  "carrera": "Diseño y Desarrollo de Software",
  "ciclo": 2,
  "email": "juan.perez@tecsup.edu.pe",
  "password": "...",
  "fotoDni": "data:image/jpeg;base64,..."
}

// POST /api/auth/login  ->  { token, usuario }
{ "email": "juan.perez@tecsup.edu.pe", "password": "..." }

// POST /api/me/reservations  (el alumno sale del token)
{ "courtId": 1, "fecha": "2026-12-07", "inicio": "09:30", "duracion": 90 }

// POST /api/reservations  ("alumno" solo si el DNI no está registrado)
{
  "courtId": 1, "fecha": "2026-12-07", "inicio": "09:30", "duracion": 90,
  "dni": "01234567",
  "alumno": {
    "nombres": "Ana", "apellidos": "Peña", "celular": "987654321",
    "carrera": "Operaciones Mineras", "ciclo": 3
  }
}

// PATCH /api/reservations/:id/ball  (uno de los dos; false quita la marca)
{ "entregado": true }
{ "devuelto": true }

// POST /api/users  (siempre crea un ENCARGADO)
{ "nombres": "Luis Soto", "email": "luis@example.com", "password": "..." }

// PUT /api/courts/:id  (al menos un campo)
{ "nombre": "Grass A", "deporte": "FUTBOL", "activa": false }
```

### Disponibilidad

```json
{
  "cancha": { "id": 1, "nombre": "Grass A", "deporte": "FUTBOL", "activa": true },
  "fecha": "2026-12-07",
  "bloques": [{ "inicio": "08:00", "fin": "08:30", "estado": "LIBRE" }]
}
```

Estados: `LIBRE`, `RESERVADA`, `ALMUERZO` o `PASADA`. Si la cancha está desactivada,
`cancha.activa` es `false`.

### Errores

Responden `{ "error": "...", "detalles": [...] }` con 400 (datos inválidos), 401 (sin sesión),
403 (sin permiso), 404, 409 (conflicto) o 429 (demasiados intentos).

## Reglas

- Horario de 08:00 a 12:00 y de 13:00 a 18:00 (hora de Lima), en bloques de media hora. Se definen en
  `src/config/horarios.js`.
- Una reserva dura media hora, 1 hora, hora y media o 2 horas, y no cruza el almuerzo.
- Un alumno puede tener una reserva por día.
- En una cancha no puede haber dos turnos seguidos de alumnos de la misma carrera y ciclo.
- No hay horarios cruzados (restricción en la base de datos).
- No se reservan medias horas terminadas ni canchas desactivadas.
- Cancelar no borra: libera el horario.
- El balón se marca como entregado (desde el día de la reserva) y luego como devuelto.
- El correo del alumno es `primernombre.primerapellido@tecsup.edu.pe`.
- Las carreras y sus ciclos están en `src/config/carreras.js`.

## Cuentas

| Tipo | Cómo se crea |
|------|--------------|
| ADMIN | `npm run db:seed` |
| ENCARGADO | solo el admin, desde su panel |
| ALUMNO | se registra con DNI, nombres, celular, carrera, ciclo y foto del DNI; o lo anota el encargado |

## Seguridad

Validación estricta en el servidor, contraseñas con bcrypt, JWT con expiración y roles, límite de
intentos de login y registro, helmet, CORS restringido, body de máximo 10 KB (1 MB solo en el
registro, por la foto), errores sin detalles internos y logs sin DNI ni contraseñas. Los endpoints
públicos no devuelven datos personales y la foto del DNI solo la ve el personal.

El correo institucional se arma con el nombre, pero **no se verifica que el buzón sea del alumno**
(haría falta enviar un código). Si dos alumnos tienen el mismo primer nombre y apellido, el segundo
no puede registrarse y debe atenderlo el encargado.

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
scripts/      base local, datos de ejemplo y ejecución de pruebas
src/
  config/       entorno, cliente Prisma, horarios y carreras
  routes/       rutas de la API
  controllers/  peticion y respuesta
  services/     reglas del negocio
  middlewares/  sesión, roles, validación, límites, registro y errores
  validators/   esquemas zod
  utils/        fechas, correo institucional, foto, Excel, log y errores
  app.js        aplicación Express
  server.js     arranque del servidor
tests/        pruebas con node:test
logs/         app.log (ignorado en git)
```
