import { Router } from 'express';
import { buscar, foto, historial } from '../controllers/students.controller.js';
import { personal } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { busqueda } from '../validators/alumnos.js';
import { paramsId } from '../validators/comunes.js';

const router = Router();

router.use(personal);

// El DNI va en el body y no en la URL, para que no quede en los registros.
router.post('/search', validar({ body: busqueda }), buscar);
router.get('/:id/photo', validar({ params: paramsId }), foto);
router.get('/:id/history', validar({ params: paramsId }), historial);

export default router;
