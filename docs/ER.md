# Diagrama entidad relación

```mermaid
erDiagram
    User ||--o{ Reservation : registra
    Court ||--o{ Reservation : tiene
    Student ||--o{ Reservation : hace

    User {
        int id PK
        string nombres
        string email UK
        string passwordHash
        enum rol "ADMIN o ENCARGADO"
        boolean activo
    }
    Court {
        int id PK
        string nombre UK
        enum deporte "FUTBOL o BASQUET"
        boolean activa
    }
    Student {
        int id PK
        string dni UK
        string nombres
        string apellidos
    }
    Reservation {
        int id PK
        int courtId FK
        int studentId FK
        int creadoPorId FK
        date fecha
        int horaInicio
        enum estado "CONFIRMADA o CANCELADA"
        boolean balonPrestado
        datetime balonDevueltoEn "opcional"
        datetime createdAt
    }
```

## Reglas que garantiza la base de datos

Son dos índices únicos parciales (solo cuentan las reservas `CONFIRMADA`), creados con SQL en la
migración `indices_unicos_parciales`:

| Índice | Columnas | Impide |
|--------|----------|--------|
| `Reservation_bloque_confirmado_key` | courtId, fecha, horaInicio | dos reservas en el mismo horario |
| `Reservation_alumno_dia_confirmado_key` | studentId, fecha | dos reservas del mismo alumno en un día |

Aunque dos peticiones lleguen a la vez, PostgreSQL solo acepta una y la API responde 409.
Las reservas no se borran: cancelar cambia el estado y libera el horario.
