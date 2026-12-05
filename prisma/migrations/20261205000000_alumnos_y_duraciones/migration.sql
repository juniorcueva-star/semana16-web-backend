-- Necesaria para comparar enteros y fechas dentro de la restricción de exclusión.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Datos del alumno y cuenta para iniciar sesión
ALTER TABLE "Student"
  ADD COLUMN "celular" VARCHAR(9),
  ADD COLUMN "carrera" VARCHAR(100),
  ADD COLUMN "ciclo" INTEGER,
  ADD COLUMN "email" VARCHAR(254),
  ADD COLUMN "passwordHash" TEXT;

CREATE UNIQUE INDEX "Student_email_key" ON "Student"("email");

CREATE TABLE "StudentPhoto" (
  "studentId" INTEGER NOT NULL,
  "mime" VARCHAR(20) NOT NULL,
  "datos" BYTEA NOT NULL,
  CONSTRAINT "StudentPhoto_pkey" PRIMARY KEY ("studentId")
);

ALTER TABLE "StudentPhoto" ADD CONSTRAINT "StudentPhoto_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reservas con inicio y fin en minutos, y entrega del balón (sin perder lo ya guardado)
ALTER TABLE "Reservation"
  ADD COLUMN "inicioMin" INTEGER,
  ADD COLUMN "finMin" INTEGER,
  ADD COLUMN "balonEntregadoEn" TIMESTAMPTZ(3);

UPDATE "Reservation" SET
  "inicioMin" = "horaInicio" * 60,
  "finMin" = ("horaInicio" + 1) * 60,
  "balonEntregadoEn" = CASE WHEN "balonPrestado" THEN "createdAt" END;

ALTER TABLE "Reservation"
  ALTER COLUMN "inicioMin" SET NOT NULL,
  ALTER COLUMN "finMin" SET NOT NULL,
  ALTER COLUMN "creadoPorId" DROP NOT NULL;

DROP INDEX "Reservation_bloque_confirmado_key";

ALTER TABLE "Reservation" DROP COLUMN "horaInicio", DROP COLUMN "balonPrestado";

ALTER TABLE "Reservation" DROP CONSTRAINT "Reservation_creadoPorId_fkey";
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_creadoPorId_fkey"
  FOREIGN KEY ("creadoPorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Máximo 2 horas por reserva
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_duracion"
  CHECK ("finMin" > "inicioMin" AND "finMin" - "inicioMin" <= 120);

-- Sin cruces: en una cancha y fecha, dos reservas confirmadas no pueden solaparse.
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_sin_cruces"
  EXCLUDE USING gist (
    "courtId" WITH =,
    "fecha" WITH =,
    int4range("inicioMin", "finMin") WITH &&
  )
  WHERE ("estado" = 'CONFIRMADA');
