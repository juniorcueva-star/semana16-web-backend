import { BLOQUES_DEL_DIA } from '../config/horarios.js';
import { prisma } from '../config/prisma.js';
import { aFechaDb, aTextoHora, deFechaDb } from '../utils/fechas.js';
import { aRespuesta, incluirDetalle } from './reservations.service.js';

// Horas en punto en las que puede empezar una reserva.
const HORAS = [
  ...new Set(BLOQUES_DEL_DIA.filter((b) => !b.almuerzo).map((b) => b.inicio - (b.inicio % 60))),
];

// Filtro opcional por rango de fechas (ambos extremos incluidos).
const enRango = ({ desde, hasta }) => ({
  fecha: {
    gte: desde ? aFechaDb(desde) : undefined,
    lte: hasta ? aFechaDb(hasta) : undefined,
  },
});

export async function estadisticas(rango) {
  const filtro = enRango(rango);
  const confirmadas = { ...filtro, estado: 'CONFIRMADA' };
  const agrupar = (by, where) => prisma.reservation.groupBy({ by, where, _count: { _all: true } });

  const [estados, porCancha, porHora, porDia, balonesPendientes, canchas] = await Promise.all([
    agrupar(['estado'], filtro),
    agrupar(['courtId'], confirmadas),
    agrupar(['inicioMin'], confirmadas),
    agrupar(['fecha'], confirmadas),
    prisma.reservation.count({
      where: { ...filtro, balonEntregadoEn: { not: null }, balonDevueltoEn: null },
    }),
    prisma.court.findMany({ orderBy: { id: 'asc' } }),
  ]);

  const total = (grupos, campo, valor) =>
    grupos.find((g) => g[campo] === valor)?._count._all ?? 0;

  // Se incluyen los ceros para que los graficos salgan completos.
  return {
    totales: {
      confirmadas: total(estados, 'estado', 'CONFIRMADA'),
      canceladas: total(estados, 'estado', 'CANCELADA'),
      balonesPendientes,
    },
    porCancha: canchas.map((c) => ({
      courtId: c.id,
      nombre: c.nombre,
      total: total(porCancha, 'courtId', c.id),
    })),
    // Una reserva que empieza y media cuenta dentro de su hora.
    porHora: HORAS.map((hora) => ({
      hora: aTextoHora(hora),
      total: total(porHora, 'inicioMin', hora) + total(porHora, 'inicioMin', hora + 30),
    })),
    porDia: porDia
      .map((g) => ({ fecha: deFechaDb(g.fecha), total: g._count._all }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
  };
}

const COLUMNAS = [
  ['id', (r) => r.id],
  ['fecha', (r) => r.fecha],
  ['inicio', (r) => r.inicio],
  ['fin', (r) => r.fin],
  ['cancha', (r) => r.cancha.nombre],
  ['estado', (r) => r.estado],
  ['dni', (r) => r.alumno.dni],
  ['nombres', (r) => r.alumno.nombres],
  ['apellidos', (r) => r.alumno.apellidos],
  ['celular', (r) => r.alumno.celular ?? ''],
  ['carrera', (r) => r.alumno.carrera ?? ''],
  ['ciclo', (r) => r.alumno.ciclo ?? ''],
  ['minutos', (r) => r.duracion],
  ['balon_entregado_en', (r) => r.balonEntregadoEn?.toISOString() ?? ''],
  ['balon_devuelto_en', (r) => r.balonDevueltoEn?.toISOString() ?? ''],
  ['registrada_por', (r) => r.registradaPor],
  ['creada_en', (r) => r.createdAt.toISOString()],
];

// Comillas siempre, y se neutralizan textos que Excel tomaria como formula.
export function celda(valor) {
  let texto = String(valor);
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return `"${texto.replaceAll('"', '""')}"`;
}

const linea = (valores) => `${valores.map(celda).join(',')}\r\n`;

// Generador: lee de la base por lotes, asi el reporte no se carga entero en memoria.
export async function* filasCsv(rango, lote = 200) {
  // El BOM permite que Excel muestre bien las tildes.
  yield `﻿${linea(COLUMNAS.map(([titulo]) => titulo))}`;

  let ultimoId = 0;
  for (;;) {
    const reservas = await prisma.reservation.findMany({
      where: { ...enRango(rango), id: { gt: ultimoId } },
      include: incluirDetalle,
      orderBy: { id: 'asc' },
      take: lote,
    });
    for (const reserva of reservas) {
      const datos = aRespuesta(reserva);
      yield linea(COLUMNAS.map(([, valor]) => valor(datos)));
    }
    if (reservas.length < lote) return;
    ultimoId = reservas.at(-1).id;
  }
}
