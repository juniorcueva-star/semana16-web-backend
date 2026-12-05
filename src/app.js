import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { registrarPeticion } from './middlewares/registro.js';
import { manejarErrores, rutaNoEncontrada } from './middlewares/errores.js';

// La aplicacion se separa del servidor para poder probarla sin fijar un puerto.
const app = express();

// En Render hay un proxy delante: asi req.ip es la IP real del cliente.
if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(registrarPeticion);
app.use(helmet()); // cabeceras de seguridad (tambien quita x-powered-by)
app.use(cors({ origin: env.FRONTEND_URL })); // solo el frontend puede llamar desde el navegador
// Solo el registro admite un body grande, porque lleva la foto del DNI.
app.use('/api/auth/register', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '10kb' }));

app.use('/api', routes);

app.use(rutaNoEncontrada);
app.use(manejarErrores);

export default app;
