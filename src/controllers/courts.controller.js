import * as servicio from '../services/courts.service.js';

export async function listar(req, res) {
  res.json({ canchas: await servicio.listarCanchas() });
}

export async function actualizar(req, res) {
  res.json({ cancha: await servicio.actualizarCancha(req.datos.params.id, req.datos.body) });
}

export async function disponibilidad(req, res) {
  const { params, query } = req.datos;
  // La disponibilidad cambia en cualquier momento: no se guarda en cache.
  res.set('Cache-Control', 'no-store');
  res.json(await servicio.disponibilidad(params.id, query.fecha));
}
