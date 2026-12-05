import { Router } from 'express';
import * as controlador from '../controllers/reservations.controller.js';
import { personal } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { paramsId, sinCampos } from '../validators/comunes.js';
import { balon, consultaReservas, reservaPorPersonal } from '../validators/reservations.js';

const router = Router();

// Todo requiere sesión de ENCARGADO o ADMIN: aquí hay datos personales.
router.use(personal);

router.post('/', validar({ body: reservaPorPersonal }), controlador.crear);
router.get('/', validar({ query: consultaReservas }), controlador.listar);
router.patch('/:id/cancel', validar({ params: paramsId, body: sinCampos }), controlador.cancelar);
router.patch('/:id/ball', validar({ params: paramsId, body: balon }), controlador.balon);

export default router;
