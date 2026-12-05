import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import * as servicio from '../services/admin.service.js';
import { logger } from '../utils/logger.js';

export async function estadisticas(req, res) {
  res.json(await servicio.estadisticas(req.datos.query));
}

export async function excel(req, res) {
  const libro = await servicio.libroExcel(req.datos.query);
  res
    .set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="reservas-por-cancha.xlsx"',
      'Cache-Control': 'no-store',
    })
    .send(libro);
}

export async function reporte(req, res) {
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="reporte-reservas.csv"',
    'Cache-Control': 'no-store',
  });

  try {
    // pipeline respeta la velocidad del cliente y cierra todo si algo falla.
    await pipeline(Readable.from(servicio.filasCsv(req.datos.query)), res);
  } catch (error) {
    // La descarga ya empezo: solo queda registrar y cortar la conexion.
    logger.error(`Reporte CSV interrumpido: ${error.code ?? error.name}`);
    res.destroy();
  }
}
