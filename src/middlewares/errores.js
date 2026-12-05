import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export function rutaNoEncontrada(req, res, next) {
  next(new AppError(404, 'Ruta no encontrada'));
}

// Express reconoce el manejador de errores porque recibe 4 parametros.
export function manejarErrores(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, detalles: err.detalles });
  }

  // Errores al leer el body (los genera express.json)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON mal formado' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El cuerpo de la peticion es demasiado grande' });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Peticion invalida' });
  }

  // Nunca se devuelven detalles internos; solo se registra el tipo de error
  // (el mensaje o el body podrian contener datos personales).
  logger.error(`Error no controlado: ${err.name} ${err.code ?? ''}`);
  res.status(500).json({ error: 'Error interno del servidor' });
}
