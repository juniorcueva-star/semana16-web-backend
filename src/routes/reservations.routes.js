import { Router } from 'express';
import * as controlador from '../controllers/reservations.controller.js';
import { personal } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { paramsId, sinCampos } from '../validators/comunes.js';
import { consultaReservas, crearReserva } from '../validators/reservations.js';

const router = Router();

// Todo requiere sesion de ENCARGADO o ADMIN: aqui hay datos personales.
router.use(personal);

router.post('/', validar({ body: crearReserva }), controlador.crear);
router.get('/', validar({ query: consultaReservas }), controlador.listar);

const porId = validar({ params: paramsId, body: sinCampos });
router.patch('/:id/cancel', porId, controlador.cancelar);
router.patch('/:id/return-ball', porId, controlador.devolverBalon);

export default router;
