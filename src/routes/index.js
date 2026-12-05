import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import courtsRoutes from './courts.routes.js';
import healthRoutes from './health.routes.js';
import reservationsRoutes from './reservations.routes.js';
import usersRoutes from './users.routes.js';

// Todas las rutas de la API cuelgan de /api
const router = Router();

router.use('/health', healthRoutes);
router.use('/admin', adminRoutes);
router.use('/auth', authRoutes);
router.use('/courts', courtsRoutes);
router.use('/reservations', reservationsRoutes);
router.use('/users', usersRoutes);

export default router;
