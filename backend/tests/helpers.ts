import request from 'supertest';
import { Express } from 'express';
import { getPool } from '../src/db/pool';
import { migrate } from '../src/db/migrate';

/** Ensures the schema exists and wipes all rows, so every test starts from a clean database. */
export async function resetDatabase(): Promise<void> {
  await migrate();
  await getPool().query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
}

// Fixed dates keep tests deterministic: one far in the future, one in the past.
export const FUTURE_DATE = '2030-06-15T19:30:00.000Z';
export const PAST_DATE = '2020-01-10T18:00:00.000Z';

export const ADMIN = { name: 'Ada Admin', email: 'admin@test.com', password: 'admin-pass-123' };
export const ALICE = { name: 'Alice', email: 'alice@test.com', password: 'alice-pass-123' };
export const BOB = { name: 'Bob', email: 'bob@test.com', password: 'bob-pass-123' };

/** Registers a user through the API and returns their JWT. */
export async function registerAndLogin(
  app: Express,
  user: { name: string; email: string; password: string },
): Promise<string> {
  await request(app).post('/api/auth/register').send(user).expect(201);
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: user.email, password: user.password })
    .expect(200);
  return res.body.token as string;
}

export function validEvent(overrides: Record<string, unknown> = {}) {
  return {
    code: 'ROCK-2030',
    name: 'Rock Night',
    venue: 'Arena One',
    category: 'concert',
    dateTime: FUTURE_DATE,
    ticketPrice: 49.5,
    seatsAvailable: 100,
    ...overrides,
  };
}

/** Inserts an event directly into the database, bypassing the API (useful for past events). */
export async function insertEvent(overrides: Record<string, unknown> = {}): Promise<number> {
  const e = validEvent(overrides);
  const { rows } = await getPool().query(
    `INSERT INTO events (code, name, venue, category, date_time, ticket_price, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [e.code, e.name, e.venue, e.category, e.dateTime, e.ticketPrice, e.seatsAvailable],
  );
  return rows[0].id;
}

export async function seatsOf(eventId: number): Promise<number> {
  const { rows } = await getPool().query('SELECT seats_available FROM events WHERE id = $1', [eventId]);
  return rows[0].seats_available;
}
