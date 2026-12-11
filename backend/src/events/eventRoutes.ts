import { RequestHandler, Router } from 'express';
import { requireAdmin } from '../middleware/auth';
import { parseOrThrow } from '../middleware/validate';
import { EventService } from './eventService';
import { createEventSchema, idParamSchema, searchEventsSchema, updateEventSchema } from './eventSchemas';

/**
 * HTTP layer for /api/events. Every route expects `authenticate` to have run first.
 * `/search` is registered before `/:id`, otherwise Express would treat "search" as an id.
 */
export function eventRoutes(events: EventService): Router {
  const router = Router();
  const id = (params: Record<string, string>) => parseOrThrow(idParamSchema, params.id);

  router.get('/', async (_req, res) => {
    res.json(await events.listUpcoming());
  });

  router.get('/search', async (req, res) => {
    res.json(await events.search(parseOrThrow(searchEventsSchema, req.query)));
  });

  router.get('/:id', async (req, res) => {
    res.json(await events.getById(id(req.params)));
  });

  const adminOnly: RequestHandler[] = [requireAdmin];

  router.post('/', ...adminOnly, async (req, res) => {
    res.status(201).json(await events.create(parseOrThrow(createEventSchema, req.body)));
  });

  router.put('/:id', ...adminOnly, async (req, res) => {
    res.json(await events.update(id(req.params), parseOrThrow(updateEventSchema, req.body)));
  });

  router.delete('/:id', ...adminOnly, async (req, res) => {
    await events.delete(id(req.params));
    res.status(204).end();
  });

  return router;
}
