import { logger } from '../utils/logger.js';

// Una linea por peticion, sin query ni body.
export function registrarPeticion(req, res, next) {
  const inicio = Date.now();
  // Por si alguien pone un DNI en la URL, se ocultan los numeros largos.
  const ruta = req.path.replace(/\d{8,}/g, '***');

  res.on('finish', () => {
    const usuario = req.usuario ? ` usuario=${req.usuario.id}` : '';
    logger.info(`${req.method} ${ruta} ${res.statusCode} ${Date.now() - inicio}ms${usuario}`);
  });

  next();
}
