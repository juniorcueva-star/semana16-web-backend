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
    participant U as Alumno o encargado
    participant API as Express
    participant DB as PostgreSQL
    U->>API: POST reserva (token)
    API->>API: sesión, rol, validación y horario
    API->>DB: transacción con candado por cancha y día
    API->>DB: ¿ya reservó hoy? ¿se cruza? ¿vecino de igual carrera y ciclo?
    alt todo bien
        DB-->>API: guardada
        API-->>U: 201
    else alguna regla falla
        API-->>U: 409 con el motivo
    end
```

## Decisiones

- **Base relacional:** usuarios, canchas, alumnos y reservas están relacionados y la propia base
  impide horarios cruzados.
- **Horas en minutos:** permite turnos de media hora y comparar rangos fácilmente.
- **Candado por cancha y día:** dos pedidos simultáneos se atienden de uno en uno, así la regla de
  carrera y ciclo no se puede saltar.
- **Hora de Lima:** el servidor puede estar en otra zona; la fecha actual se calcula con
  `America/Lima`.
- **Media hora en curso:** cuenta como pasada cuando termina, así se puede atender a quien llega
  justo.
- **Foto del DNI en la base:** el disco del plan gratuito de Render se borra en cada despliegue. El
  celular la achica antes de enviarla.
- **Dos tipos de cuenta:** alumnos y personal en tablas separadas; el rol del token dice dónde buscar.
- **Sesión:** JWT con expiración. En cada petición se confirma que la cuenta siga existiendo y activa.
