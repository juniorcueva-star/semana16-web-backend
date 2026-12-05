# Arquitectura

```mermaid
flowchart LR
    A[Alumno o encargado<br/>navegador] -->|HTTPS| B[Next.js<br/>Vercel]
    B -->|API REST con JSON| C[Express<br/>Render]
    C -->|Prisma| D[(PostgreSQL<br/>Neon)]
```

El frontend (Next.js) está en [su propio repositorio](https://github.com/juniorcueva-star/semana16-web-frontend).
El navegador solo habla con Next, y Next llama a Express guardando el token en una cookie `httpOnly`.

## Capas del backend

```mermaid
flowchart LR
    P[Petición] --> M[Middlewares<br/>registro, helmet, CORS,<br/>sesión, rol, validación]
    M --> R[Ruta] --> C[Controlador] --> S[Servicio] --> DB[(Base de datos)]
```

| Capa | Responsabilidad |
|------|-----------------|
| `routes` | qué URL existe y qué middlewares pasa |
| `middlewares` | seguridad y validación antes de llegar a la lógica |
| `controllers` | leen la petición y arman la respuesta |
| `services` | reglas del negocio y consultas |
| `validators` | esquemas zod en modo estricto |

## Cómo se registra una reserva

```mermaid
sequenceDiagram
    participant E as Encargado
    participant API as Express
    participant DB as PostgreSQL
    E->>API: POST /api/reservations (token)
    API->>API: sesión, rol y validación
    API->>DB: transacción: alumno + reserva
    alt horario libre
        DB-->>API: guardada
        API-->>E: 201
    else índice único violado
        DB-->>API: error
        API-->>E: 409
    end
```

## Decisiones

- **Base relacional:** usuarios, canchas, alumnos y reservas están relacionados y la propia base
  impide horarios duplicados.
- **Hora de Lima:** el servidor puede estar en otra zona; la fecha actual se calcula con
  `America/Lima`.
- **Bloque en curso:** un horario cuenta como pasado cuando termina, así se puede registrar a quien
  llega a las 15:10 para el bloque de las 15:00.
- **Alumno identificado por DNI:** si vuelve a reservar, se actualizan sus nombres.
- **Sesión:** JWT con expiración. En cada petición se confirma que el usuario siga activo.
