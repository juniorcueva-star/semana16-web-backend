import { Router } from 'express';
import { login, perfil } from '../controllers/auth.controller.js';
import { registrar } from '../controllers/students.controller.js';
import { autenticar } from '../middlewares/auth.js';
import { limiteLogin, limiteRegistro } from '../middlewares/limites.js';
import { validar } from '../middlewares/validar.js';
import { registro } from '../validators/alumnos.js';
import * as esquemas from '../validators/auth.js';

const router = Router();

// Registro público solo de alumnos. Las cuentas de encargado las crea el admin.
router.post('/register', limiteRegistro, validar({ body: registro }), registrar);
router.post('/login', limiteLogin, validar({ body: esquemas.login }), login);
router.get('/me', autenticar, perfil);

export default router;
