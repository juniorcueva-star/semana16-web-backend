export function obtenerSalud(req, res) {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
}
