import { crearEncargado } from '../services/users.service.js';

export async function crear(req, res) {
  res.status(201).json({ usuario: await crearEncargado(req.datos.body) });
}
