import { Router } from 'express';
import { parseOrThrow } from '../middleware/validate';
import { loginSchema, registerSchema } from './authSchemas';
import { AuthService } from './authService';

/** HTTP layer for /api/auth: validates input, delegates to AuthService. */
export function authRoutes(auth: AuthService): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const result = await auth.register(parseOrThrow(registerSchema, req.body));
    res.status(201).json(result);
  });

  router.post('/login', async (req, res) => {
    const result = await auth.login(parseOrThrow(loginSchema, req.body));
    res.json(result);
  });

  return router;
}
