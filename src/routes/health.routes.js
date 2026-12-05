import { Router } from 'express';
import { obtenerSalud } from '../controllers/health.controller.js';

const router = Router();

router.get('/', obtenerSalud);

export default router;
