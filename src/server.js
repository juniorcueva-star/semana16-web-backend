import app from './app.js';
import { env } from './config/env.js';

const servidor = app.listen(env.PORT, (error) => {
  if (error) throw error;
  console.log(`API escuchando en el puerto ${env.PORT}`);
});

// Render envia SIGTERM al redesplegar: se termina lo pendiente antes de salir.
process.on('SIGTERM', () => {
  servidor.close(() => process.exit(0));
});
