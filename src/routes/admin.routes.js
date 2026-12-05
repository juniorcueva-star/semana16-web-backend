import { Router } from 'express';
import { estadisticas, excel, reporte } from '../controllers/admin.controller.js';
import { soloAdmin } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { consultaRango } from '../validators/admin.js';

const router = Router();

router.use(soloAdmin);
router.get('/stats', validar({ query: consultaRango }), estadisticas);
router.get('/report.csv', validar({ query: consultaRango }), reporte);
router.get('/report.xlsx', validar({ query: consultaRango }), excel);

export default router;
