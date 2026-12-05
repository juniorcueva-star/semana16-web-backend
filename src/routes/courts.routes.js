import { Router } from 'express';
import { actualizar, disponibilidad, listar } from '../controllers/courts.controller.js';
import { soloAdmin } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { paramsId } from '../validators/comunes.js';
import { consultaDisponibilidad, editarCancha } from '../validators/courts.js';

const router = Router();

router.get('/', listar);
router.get(
  '/:id/availability',
  validar({ params: paramsId, query: consultaDisponibilidad }),
  disponibilidad,
);
router.put('/:id', soloAdmin, validar({ params: paramsId, body: editarCancha }), actualizar);

export default router;
