import { Router } from 'express';
import { currentUser, requireAdmin } from '../middleware/auth';
import { parseOrThrow } from '../middleware/validate';
import { EventService } from '../events/eventService';
import { idParamSchema } from '../events/eventSchemas';
import { addSeatsSchema, bookTicketsSchema } from './bookingSchemas';
import { BookingService } from './bookingService';

/** Routes nested under /api/events/:id (booking tickets, adding seats). Expects `authenticate` first. */
export function eventBookingRoutes(bookings: BookingService, events: EventService): Router {
  const router = Router();

  router.post('/:id/book', async (req, res) => {
    const eventId = parseOrThrow(idParamSchema, req.params.id);
    const { tickets } = parseOrThrow(bookTicketsSchema, req.body);
    res.status(201).json(await bookings.book(currentUser(req).id, eventId, tickets));
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const eventId = parseOrThrow(idParamSchema, req.params.id);
    const { seats } = parseOrThrow(addSeatsSchema, req.body);
    res.json(await events.addSeats(eventId, seats));
  });

  return router;
}

/** Routes under /api/bookings. Expects `authenticate` first. */
export function bookingRoutes(bookings: BookingService): Router {
  const router = Router();

  router.get('/me', async (req, res) => {
    res.json(await bookings.listForUser(currentUser(req).id));
  });

  router.post('/:id/cancel', async (req, res) => {
    const bookingId = parseOrThrow(idParamSchema, req.params.id);
    res.json(await bookings.cancel(currentUser(req).id, bookingId));
  });

  return router;
}
