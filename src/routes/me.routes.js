// Lo que hace el alumno con su propia cuenta.
import { Router } from 'express';
import {
  cancelar,
  miFoto,
  misReservas,
  perfil,
  reservar,
} from '../controllers/students.controller.js';
import { soloAlumno } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { paramsId, sinCampos } from '../validators/comunes.js';
import { reservaPropia } from '../validators/reservations.js';

const router = Router();

router.use(soloAlumno);

router.get('/', perfil);
router.get('/photo', miFoto);
router.get('/reservations', misReservas);
router.post('/reservations', validar({ body: reservaPropia }), reservar);
router.patch('/reservations/:id/cancel', validar({ params: paramsId, body: sinCampos }), cancelar);

export default router;
