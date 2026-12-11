import { DatabaseError } from 'pg';
import { Queryable } from '../db/pool';
import { ConflictError } from '../errors';
import { Category, CreateEventInput, EventFilters, UpdateEventInput } from './eventSchemas';

export interface Event {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

/** Data access for events. All SQL for the `events` table lives here. */
export interface EventRepository {
  create(input: CreateEventInput): Promise<Event>;
  findById(id: number): Promise<Event | null>;
  /** Upcoming events (date in the future) matching the filters, soonest first. */
  findUpcoming(filters?: EventFilters): Promise<Event[]>;
  /** Returns the updated event, or null if it does not exist. */
  update(id: number, changes: UpdateEventInput): Promise<Event | null>;
  /** Returns false if the event does not exist. */
  delete(id: number): Promise<boolean>;
  /** Like findById, but locks the row until the surrounding transaction ends. */
  findByIdForUpdate(id: number): Promise<Event | null>;
  /** Adds `delta` seats (negative to remove). Returns the updated event, or null if it does not exist. */
  adjustSeats(id: number, delta: number): Promise<Event | null>;
}

const COLUMNS = `id, code, name, venue, category, date_time AS "dateTime",
  ticket_price AS "ticketPrice", seats_available AS "seatsAvailable"`;

/** Maps API field names to column names, for building UPDATE statements safely. */
const UPDATABLE_COLUMNS: Record<keyof UpdateEventInput, string> = {
  code: 'code',
  name: 'name',
  venue: 'venue',
  category: 'category',
  dateTime: 'date_time',
  ticketPrice: 'ticket_price',
  seatsAvailable: 'seats_available',
};

const UNIQUE_VIOLATION = '23505';

/** Turns the database's unique-constraint error into a clear 409 for the client. */
function rethrowDuplicateCode(error: unknown, code: string | undefined): never {
  if (error instanceof DatabaseError && error.code === UNIQUE_VIOLATION && error.constraint === 'events_code_key') {
    throw new ConflictError(`An event with code "${code}" already exists`);
  }
  throw error;
}

export class PgEventRepository implements EventRepository {
  constructor(private readonly db: Queryable) {}

  async create(input: CreateEventInput): Promise<Event> {
    try {
      const { rows } = await this.db.query(
        `INSERT INTO events (code, name, venue, category, date_time, ticket_price, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNS}`,
        [input.code, input.name, input.venue, input.category, input.dateTime, input.ticketPrice, input.seatsAvailable],
      );
      return rows[0];
    } catch (error) {
      rethrowDuplicateCode(error, input.code);
    }
  }

  async findById(id: number): Promise<Event | null> {
    const { rows } = await this.db.query(`SELECT ${COLUMNS} FROM events WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async findUpcoming(filters: EventFilters = {}): Promise<Event[]> {
    const conditions = ['date_time > now()'];
    const params: unknown[] = [];
    const add = (sqlWithPlaceholder: string, value: unknown) => {
      params.push(value);
      conditions.push(sqlWithPlaceholder.replace('?', `$${params.length}`));
    };

    if (filters.name) add('name ILIKE ?', `%${escapeLike(filters.name)}%`);
    if (filters.venue) add('venue ILIKE ?', `%${escapeLike(filters.venue)}%`);
    if (filters.category) add('category = ?', filters.category);
    if (filters.dateFrom) add('date_time >= ?', filters.dateFrom);
    if (filters.dateTo) add('date_time <= ?', filters.dateTo);
    if (filters.minPrice !== undefined) add('ticket_price >= ?', filters.minPrice);
    if (filters.maxPrice !== undefined) add('ticket_price <= ?', filters.maxPrice);

    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} FROM events WHERE ${conditions.join(' AND ')} ORDER BY date_time ASC, id ASC`,
      params,
    );
    return rows;
  }

  async update(id: number, changes: UpdateEventInput): Promise<Event | null> {
    const entries = Object.entries(changes).filter(([, value]) => value !== undefined) as [keyof UpdateEventInput, unknown][];
    const assignments = entries.map(([field], i) => `${UPDATABLE_COLUMNS[field]} = $${i + 2}`);
    try {
      const { rows } = await this.db.query(
        `UPDATE events SET ${assignments.join(', ')} WHERE id = $1 RETURNING ${COLUMNS}`,
        [id, ...entries.map(([, value]) => value)],
      );
      return rows[0] ?? null;
    } catch (error) {
      rethrowDuplicateCode(error, changes.code);
    }
  }

  async delete(id: number): Promise<boolean> {
    const { rowCount } = await this.db.query('DELETE FROM events WHERE id = $1', [id]);
    return rowCount === 1;
  }

  async findByIdForUpdate(id: number): Promise<Event | null> {
    const { rows } = await this.db.query(`SELECT ${COLUMNS} FROM events WHERE id = $1 FOR UPDATE`, [id]);
    return rows[0] ?? null;
  }

  async adjustSeats(id: number, delta: number): Promise<Event | null> {
    const { rows } = await this.db.query(
      `UPDATE events SET seats_available = seats_available + $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, delta],
    );
    return rows[0] ?? null;
  }
}

/** Escapes % and _ so user input is matched literally inside ILIKE patterns. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
