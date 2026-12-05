import { Router } from 'express';
import authRoutes from './auth.routes.js';
import courtsRoutes from './courts.routes.js';
import healthRoutes from './health.routes.js';
import reservationsRoutes from './reservations.routes.js';
import usersRoutes from './users.routes.js';

// Todas las rutas de la API cuelgan de /api
const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/courts', courtsRoutes);
router.use('/reservations', reservationsRoutes);
router.use('/users', usersRoutes);

export default router;
