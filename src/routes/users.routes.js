import { Router } from 'express';
import { crear } from '../controllers/users.controller.js';
import { soloAdmin } from '../middlewares/auth.js';
import { validar } from '../middlewares/validar.js';
import { crearUsuario } from '../validators/users.js';

const router = Router();

// No hay registro publico: solo el admin crea usuarios.
router.post('/', soloAdmin, validar({ body: crearUsuario }), crear);

export default router;
