import { Router } from 'express';
import { login, perfil } from '../controllers/auth.controller.js';
import { autenticar } from '../middlewares/auth.js';
import { limiteLogin } from '../middlewares/limites.js';
import { validar } from '../middlewares/validar.js';
import * as esquemas from '../validators/auth.js';

const router = Router();

router.post('/login', limiteLogin, validar({ body: esquemas.login }), login);
router.get('/me', autenticar, perfil);

export default router;
