-- Sin cruces: una cancha solo puede tener una reserva CONFIRMADA por fecha y hora.
-- Al cancelar, la fila queda guardada pero deja de contar y el horario se libera.
CREATE UNIQUE INDEX "Reservation_bloque_confirmado_key"
  ON "Reservation" ("courtId", "fecha", "horaInicio")
  WHERE "estado" = 'CONFIRMADA';

-- Un alumno puede tener como maximo una reserva CONFIRMADA por dia.
CREATE UNIQUE INDEX "Reservation_alumno_dia_confirmado_key"
  ON "Reservation" ("studentId", "fecha")
  WHERE "estado" = 'CONFIRMADA';
