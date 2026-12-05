import { z } from 'zod';
import { email } from './comunes.js';

export const login = z.strictObject({
  email,
  password: z.string().min(1).max(200),
});
