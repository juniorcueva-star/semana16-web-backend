import { CARRERAS } from '../config/carreras.js';
import * as reservas from '../services/reservations.service.js';
import * as alumnos from '../services/students.service.js';

export function carreras(req, res) {
  res.json({ carreras: CARRERAS });
}

export async function registrar(req, res) {
  res.status(201).json(await alumnos.registrarAlumno(req.datos.body));
}

export async function buscar(req, res) {
  res.json({ alumno: await alumnos.buscarPorDni(req.datos.body.dni) });
}

export async function foto(req, res) {
  const { mime, datos } = await alumnos.obtenerFoto(req.datos.params.id);
  res.set({ 'Content-Type': mime, 'Cache-Control': 'no-store' }).send(datos);
}

export async function misReservas(req, res) {
  res.json({ reservas: await reservas.reservasDelAlumno(req.usuario.id) });
}

export async function reservar(req, res) {
  const reserva = await reservas.crearReserva({ ...req.datos.body, studentId: req.usuario.id });
  res.status(201).json({ reserva });
}

export async function cancelar(req, res) {
  res.json({ reserva: await reservas.cancelarPropia(req.datos.params.id, req.usuario.id) });
}
