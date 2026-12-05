import { AppError } from '../utils/AppError.js';

// Valida body, query y params con zod. Deja el resultado limpio en req.datos.
export const validar =
  (esquemas) =>
  (req, res, next) => {
    req.datos = {};

    for (const [parte, esquema] of Object.entries(esquemas)) {
      const resultado = esquema.safeParse(req[parte] ?? {});

      if (!resultado.success) {
        // Solo el campo y el motivo: nunca se repite el valor recibido.
        const detalles = resultado.error.issues.map((problema) => ({
          campo: problema.path.join('.') || parte,
          mensaje:
            problema.code === 'unrecognized_keys' ? 'Hay campos no permitidos' : problema.message,
        }));
        return next(new AppError(400, 'Datos invalidos', detalles));
      }

      req.datos[parte] = resultado.data;
    }

    next();
  };
