import { NotFoundError } from '../errors';
import { Event, EventRepository } from './eventRepository';
import { CreateEventInput, EventFilters, UpdateEventInput } from './eventSchemas';

/** Business logic for events. Authorisation (admin-only) is enforced by the routes. */
export class EventService {
  constructor(private readonly events: EventRepository) {}

  create(input: CreateEventInput): Promise<Event> {
    return this.events.create(input);
  }

  listUpcoming(): Promise<Event[]> {
    return this.events.findUpcoming();
  }

  search(filters: EventFilters): Promise<Event[]> {
    return this.events.findUpcoming(filters);
  }

  async getById(id: number): Promise<Event> {
    return this.orNotFound(await this.events.findById(id), id);
  }

  async update(id: number, changes: UpdateEventInput): Promise<Event> {
    return this.orNotFound(await this.events.update(id, changes), id);
  }

  async delete(id: number): Promise<void> {
    if (!(await this.events.delete(id))) throw notFound(id);
  }

  async addSeats(id: number, seats: number): Promise<Event> {
    return this.orNotFound(await this.events.adjustSeats(id, seats), id);
  }

  private orNotFound(event: Event | null, id: number): Event {
    if (!event) throw notFound(id);
    return event;
  }
}

function notFound(id: number): NotFoundError {
  return new NotFoundError(`Event ${id} not found`);
}
