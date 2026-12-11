import express, { Express } from 'express';
import cors from 'cors';
import { config } from './config';
import { getPool, withTransaction } from './db/pool';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authenticate } from './middleware/auth';
import { PgUserRepository } from './auth/userRepository';
import { TokenService } from './auth/tokenService';
import { AuthService } from './auth/authService';
import { authRoutes } from './auth/authRoutes';
import { PgEventRepository } from './events/eventRepository';
import { EventService } from './events/eventService';
import { eventRoutes } from './events/eventRoutes';
import { PgBookingRepository } from './bookings/bookingRepository';
import { BookingService, TransactionRunner } from './bookings/bookingService';
import { bookingRoutes, eventBookingRoutes } from './bookings/bookingRoutes';

/**
 * Builds the Express application and wires dependencies together (the composition root).
 * Kept separate from server.ts so tests can drive it with Supertest.
 */
export function createApp(): Express {
  const pool = getPool();
  const tokens = new TokenService(config.jwtSecret, config.jwtExpiresIn);
  const requireAuth = authenticate(tokens);

  const inTransaction: TransactionRunner = (work) =>
    withTransaction((client) =>
      work({ events: new PgEventRepository(client), bookings: new PgBookingRepository(client) }),
    );

  const authService = new AuthService(new PgUserRepository(pool), tokens, config.adminEmails);
  const eventService = new EventService(new PgEventRepository(pool));
  const bookingService = new BookingService(inTransaction, new PgBookingRepository(pool));

  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(authService));
  app.use('/api/events', requireAuth, eventBookingRoutes(bookingService, eventService), eventRoutes(eventService));
  app.use('/api/bookings', requireAuth, bookingRoutes(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
