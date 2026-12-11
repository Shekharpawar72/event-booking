import express, { Express } from 'express';
import cors from 'cors';
import { config } from './config';
import { getPool } from './db/pool';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { PgUserRepository } from './auth/userRepository';
import { TokenService } from './auth/tokenService';
import { AuthService } from './auth/authService';
import { authRoutes } from './auth/authRoutes';
import { authenticate } from './middleware/auth';
import { PgEventRepository } from './events/eventRepository';
import { EventService } from './events/eventService';
import { eventRoutes } from './events/eventRoutes';

/**
 * Builds the Express application and wires dependencies together (the composition root).
 * Kept separate from server.ts so tests can drive it with Supertest.
 */
export function createApp(): Express {
  const pool = getPool();
  const tokens = new TokenService(config.jwtSecret, config.jwtExpiresIn);
  const authService = new AuthService(new PgUserRepository(pool), tokens, config.adminEmails);
  const eventService = new EventService(new PgEventRepository(pool));
  const requireAuth = authenticate(tokens);

  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(authService));
  app.use('/api/events', requireAuth, eventRoutes(eventService));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
