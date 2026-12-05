# Reserva de canchas deportivas - Backend

API REST para reservar 3 canchas sinteticas (Futbol 1, Futbol 2 y Basquet).
El frontend esta en [semana16-web-frontend](https://github.com/juniorcueva-star/semana16-web-frontend).

## Tecnologias

Node.js, Express 5 y zod. En las siguientes fases: PostgreSQL (Neon) con Prisma, JWT y bcrypt.

## Requisitos

Node.js 22.12 o superior.

## Instalacion y ejecucion

```bash
npm install
cp .env.example .env   # En PowerShell: Copy-Item .env.example .env
npm run dev            # desarrollo, se reinicia al guardar
npm start              # produccion
npm test               # pruebas
```

Comprobar que funciona: http://localhost:4000/api/health

## Estructura

```
src/
  config/        configuracion y variables de entorno
  routes/        rutas de la API
  controllers/   reciben la peticion y arman la respuesta
  middlewares/   manejo de errores (luego: autenticacion y roles)
  utils/         utilidades compartidas
  app.js         aplicacion Express
  server.js      arranque del servidor
tests/           pruebas con node:test
```

## Endpoints disponibles

| Metodo | Ruta        | Acceso  |
|--------|-------------|---------|
| GET    | /api/health | publico |

## Avance

- [x] 1. Base del proyecto y README
- [ ] 2. Prisma, modelos, migracion, indice unico y seed
- [ ] 3. Autenticacion, roles y seguridad
- [ ] 4. Canchas y disponibilidad
- [ ] 5. Reservas, validaciones y balon
- [ ] 6. Estadisticas, CSV, logs, pruebas y despliegue en Render
