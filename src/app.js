import express from 'express';
import routes from './routes/index.js';
import { manejarErrores, rutaNoEncontrada } from './middlewares/errores.js';

// La aplicacion se separa del servidor para poder probarla sin fijar un puerto.
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));

app.use('/api', routes);

app.use(rutaNoEncontrada);
app.use(manejarErrores);

export default app;
