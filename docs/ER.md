# Diagrama entidad relación

```mermaid
erDiagram
    User |o--o{ Reservation : registra
    Court ||--o{ Reservation : tiene
    Student ||--o{ Reservation : hace
    Student ||--o| StudentPhoto : tiene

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
        string celular
        string carrera
        int ciclo
        string email UK "opcional"
        string passwordHash "opcional"
    }
    StudentPhoto {
        int studentId PK, FK
        string mime
        bytes datos
    }
    Reservation {
        int id PK
        int courtId FK
        int studentId FK
        int creadoPorId FK "vacío si reservó el alumno"
        date fecha
        int inicioMin "minutos desde medianoche"
        int finMin
        enum estado "CONFIRMADA o CANCELADA"
        datetime balonEntregadoEn "opcional"
        datetime balonDevueltoEn "opcional"
        datetime createdAt
    }
```

## Reglas que garantiza la base de datos

| Regla | Cómo | Impide |
|-------|------|--------|
| `Reservation_sin_cruces` | restricción de exclusión (GiST) sobre cancha, fecha y rango de minutos | dos reservas que se solapen |
| `Reservation_alumno_dia_confirmado_key` | índice único parcial sobre alumno y fecha | dos reservas de un alumno en un día |
| `Reservation_duracion` | restricción CHECK | reservas de más de 2 horas |

Las dos primeras solo cuentan las reservas `CONFIRMADA`: cancelar cambia el estado y libera el
horario, sin borrar nada.

La regla de "misma carrera y ciclo no van seguidos" depende de otras filas, así que se revisa en el
servidor dentro de una transacción con un candado por cancha y día.

Los alumnos y el personal están en tablas separadas. La foto del DNI tiene su propia tabla para no
cargarla en cada consulta.
