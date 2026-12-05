import { Router } from 'express';
import healthRoutes from './health.routes.js';

// Todas las rutas de la API cuelgan de /api
const router = Router();

router.use('/health', healthRoutes);

export default router;
