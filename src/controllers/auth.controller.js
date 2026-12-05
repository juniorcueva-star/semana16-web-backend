import { iniciarSesion } from '../services/auth.service.js';

export async function login(req, res) {
  res.json(await iniciarSesion(req.datos.body));
}

export function perfil(req, res) {
  res.json({ usuario: req.usuario });
}
