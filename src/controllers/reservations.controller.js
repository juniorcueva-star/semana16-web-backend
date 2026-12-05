import * as servicio from '../services/reservations.service.js';

export async function crear(req, res) {
  const reserva = await servicio.crearReserva(req.datos.body, req.usuario.id);
  res.status(201).json({ reserva });
}

export async function listar(req, res) {
  res.json({ reservas: await servicio.listarReservas(req.datos.query) });
}

export async function cancelar(req, res) {
  res.json({ reserva: await servicio.cancelarReserva(req.datos.params.id) });
}

export async function devolverBalon(req, res) {
  res.json({ reserva: await servicio.devolverBalon(req.datos.params.id) });
}
