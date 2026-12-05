import { Router } from 'express';
import { carreras } from '../controllers/students.controller.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import courtsRoutes from './courts.routes.js';
import healthRoutes from './health.routes.js';
import meRoutes from './me.routes.js';
import reservationsRoutes from './reservations.routes.js';
import studentsRoutes from './students.routes.js';
import usersRoutes from './users.routes.js';

// Todas las rutas de la API cuelgan de /api
const router = Router();

router.use('/health', healthRoutes);
router.use('/admin', adminRoutes);
router.use('/auth', authRoutes);
router.use('/courts', courtsRoutes);
router.use('/me', meRoutes);
router.use('/reservations', reservationsRoutes);
router.use('/students', studentsRoutes);
router.use('/users', usersRoutes);
router.get('/careers', carreras);

export default router;
