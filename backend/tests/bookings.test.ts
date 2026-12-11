import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/db/pool';
import { ADMIN, ALICE, BOB, PAST_DATE, insertEvent, registerAndLogin, resetDatabase, seatsOf } from './helpers';

const app = createApp();
let adminToken: string;
let aliceToken: string;
let bobToken: string;

beforeEach(async () => {
  await resetDatabase();
  [adminToken, aliceToken, bobToken] = await Promise.all([
    registerAndLogin(app, ADMIN),
    registerAndLogin(app, ALICE),
    registerAndLogin(app, BOB),
  ]);
});
afterAll(closePool);

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const book = (eventId: number, body: unknown, token = aliceToken) =>
  request(app).post(`/api/events/${eventId}/book`).set(auth(token)).send(body as object);
const cancel = (bookingId: number, token = aliceToken) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(auth(token));

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats', async () => {
    const id = await insertEvent({ seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${id}/add-seats`).set(auth(adminToken)).send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(60);
    expect(await seatsOf(id)).toBe(60);
  });

  it('forbids a normal user with 403', async () => {
    const id = await insertEvent({ seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${id}/add-seats`).set(auth(aliceToken)).send({ seats: 5 });

    expect(res.status).toBe(403);
    expect(await seatsOf(id)).toBe(10);
  });

  it.each([0, -3, 2.5, '5', null])('rejects seats = %p with 400', async (seats) => {
    const id = await insertEvent({ seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${id}/add-seats`).set(auth(adminToken)).send({ seats });

    expect(res.status).toBe(400);
    expect(await seatsOf(id)).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(app).post('/api/events/9999/add-seats').set(auth(adminToken)).send({ seats: 5 });
    expect(res.status).toBe(404);
  });
});

describe('POST /api/events/:id/book', () => {
  it('books tickets, records the booking and reduces seats', async () => {
    const id = await insertEvent({ seatsAvailable: 10, ticketPrice: 49.5 });
    const res = await book(id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: expect.any(Number),
      eventId: id,
      tickets: 3,
      totalPrice: 148.5,
      status: 'CONFIRMED',
      bookedAt: expect.any(String),
      cancelledAt: null,
      event: { id, code: 'ROCK-2030', name: 'Rock Night' },
    });
    expect(await seatsOf(id)).toBe(7);
  });

  it('stores the user, event, tickets, total, time and status in the database', async () => {
    const id = await insertEvent({ ticketPrice: 20 });
    const before = Date.now();
    await book(id, { tickets: 2 }).expect(201);

    const { rows } = await getPool().query(
      `SELECT u.email, b.event_id, b.tickets, b.total_price, b.booked_at, b.status
       FROM bookings b JOIN users u ON u.id = b.user_id`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: ALICE.email, event_id: id, tickets: 2, total_price: 40, status: 'CONFIRMED' });
    expect(new Date(rows[0].booked_at).getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('keeps the price paid even if the ticket price changes later', async () => {
    const id = await insertEvent({ ticketPrice: 10 });
    await book(id, { tickets: 2 }).expect(201);
    await request(app).put(`/api/events/${id}`).set(auth(adminToken)).send({ ticketPrice: 99 }).expect(200);

    const res = await request(app).get('/api/bookings/me').set(auth(aliceToken));
    expect(res.body[0].totalPrice).toBe(20);
  });

  it('allows booking exactly the remaining seats', async () => {
    const id = await insertEvent({ seatsAvailable: 4 });

    expect((await book(id, { tickets: 4 })).status).toBe(201);
    expect(await seatsOf(id)).toBe(0);
  });

  it.each([
    ['zero', 0],
    ['negative', -2],
    ['fractional', 1.5],
    ['a numeric string', '2'],
    ['null', null],
    ['missing', undefined],
  ])('rejects %s tickets with 400 and leaves seats unchanged', async (_label, tickets) => {
    const id = await insertEvent({ seatsAvailable: 10 });
    const res = await book(id, { tickets });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/tickets/i);
    expect(await seatsOf(id)).toBe(10);
  });

  it('rejects more tickets than seats available with 409 and leaves seats unchanged', async () => {
    const id = await insertEvent({ seatsAvailable: 3 });
    const res = await book(id, { tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Only 3 seats are available for this event');
    expect(await seatsOf(id)).toBe(3);
  });

  it('rejects booking a sold-out event with 409', async () => {
    const id = await insertEvent({ seatsAvailable: 0 });
    const res = await book(id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('This event is sold out');
  });

  it('rejects booking an event that has already happened with 409', async () => {
    const id = await insertEvent({ dateTime: PAST_DATE, seatsAvailable: 10 });
    const res = await book(id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('This event has already started and can no longer be booked');
    expect(await seatsOf(id)).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await book(9999, { tickets: 1 })).status).toBe(404);
  });

  it('requires authentication', async () => {
    const id = await insertEvent();
    expect((await request(app).post(`/api/events/${id}/book`).send({ tickets: 1 })).status).toBe(401);
  });

  it('never oversells when many users book the last seats at the same time', async () => {
    const id = await insertEvent({ seatsAvailable: 5 });
    const tokens = [aliceToken, bobToken];

    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => book(id, { tickets: 1 }, tokens[i % 2])));

    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await seatsOf(id)).toBe(0);
    const { rows } = await getPool().query('SELECT COALESCE(SUM(tickets), 0)::int AS sold FROM bookings WHERE event_id = $1', [id]);
    expect(rows[0].sold).toBe(5);
  });
});

describe('GET /api/bookings/me', () => {
  it("returns only the caller's bookings, newest first, with event details", async () => {
    const rock = await insertEvent({ code: 'ROCK' });
    const jazz = await insertEvent({ code: 'JAZZ', name: 'Jazz Night' });
    await book(rock, { tickets: 1 }).expect(201);
    await book(jazz, { tickets: 2 }, bobToken).expect(201);
    await book(jazz, { tickets: 2 }).expect(201);

    const res = await request(app).get('/api/bookings/me').set(auth(aliceToken));

    expect(res.status).toBe(200);
    expect(res.body.map((b: { event: { code: string } }) => b.event.code)).toEqual(['JAZZ', 'ROCK']);
    expect(res.body[0].event).toMatchObject({ name: 'Jazz Night', venue: 'Arena One', dateTime: expect.any(String) });
  });

  it('includes cancelled bookings and bookings for past events', async () => {
    const id = await insertEvent();
    const booking = (await book(id, { tickets: 1 })).body;
    await cancel(booking.id).expect(200);

    const res = await request(app).get('/api/bookings/me').set(auth(aliceToken));
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe('CANCELLED');
  });

  it('requires authentication', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  async function bookedEvent(seats = 10, tickets = 3) {
    const eventId = await insertEvent({ seatsAvailable: seats });
    const booking = (await book(eventId, { tickets }).expect(201)).body;
    return { eventId, bookingId: booking.id as number };
  }

  it('cancels the booking and returns its tickets to the event', async () => {
    const { eventId, bookingId } = await bookedEvent(10, 3);
    expect(await seatsOf(eventId)).toBe(7);

    const res = await cancel(bookingId);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: bookingId, status: 'CANCELLED', cancelledAt: expect.any(String) });
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('does not let another user cancel the booking', async () => {
    const { eventId, bookingId } = await bookedEvent();
    const res = await cancel(bookingId, bobToken);

    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('You can only cancel your own bookings');
    expect(await seatsOf(eventId)).toBe(7);
  });

  it('does not let an admin cancel someone else\'s booking', async () => {
    const { bookingId } = await bookedEvent();
    expect((await cancel(bookingId, adminToken)).status).toBe(403);
  });

  it('rejects a second cancellation with 409 and does not return seats twice', async () => {
    const { eventId, bookingId } = await bookedEvent(10, 3);
    await cancel(bookingId).expect(200);

    const res = await cancel(bookingId);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('This booking is already cancelled');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('returns seats only once when the same booking is cancelled twice at the same time', async () => {
    const { eventId, bookingId } = await bookedEvent(10, 3);

    const results = await Promise.all([cancel(bookingId), cancel(bookingId), cancel(bookingId)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('rejects cancelling once the event has started', async () => {
    const { eventId, bookingId } = await bookedEvent(10, 3);
    await getPool().query('UPDATE events SET date_time = $1 WHERE id = $2', [PAST_DATE, eventId]);

    const res = await cancel(bookingId);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('This event has already started, so the booking can no longer be cancelled');
    expect(await seatsOf(eventId)).toBe(7);
  });

  it('returns 404 for an unknown booking', async () => {
    expect((await cancel(9999)).status).toBe(404);
  });

  it('returns 400 for a non-numeric booking id', async () => {
    expect((await request(app).post('/api/bookings/abc/cancel').set(auth(aliceToken))).status).toBe(400);
  });
});

describe('deleting an event', () => {
  it('also removes its bookings', async () => {
    const id = await insertEvent();
    await book(id, { tickets: 1 }).expect(201);

    await request(app).delete(`/api/events/${id}`).set(auth(adminToken)).expect(204);

    const res = await request(app).get('/api/bookings/me').set(auth(aliceToken));
    expect(res.body).toEqual([]);
  });
});
