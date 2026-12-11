import request from 'supertest';
import { createApp } from '../src/app';
import { closePool } from '../src/db/pool';
import { ADMIN, ALICE, FUTURE_DATE, PAST_DATE, insertEvent, registerAndLogin, resetDatabase, validEvent } from './helpers';

const app = createApp();
let adminToken: string;
let userToken: string;

beforeEach(async () => {
  await resetDatabase();
  adminToken = await registerAndLogin(app, ADMIN);
  userToken = await registerAndLogin(app, ALICE);
});
afterAll(closePool);

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('authentication on event routes', () => {
  it('rejects requests without a token with 401', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('rejects a malformed or forged token with 401', async () => {
    const res = await request(app).get('/api/events').set('Authorization', 'Bearer not.a.real-token');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid or expired token/i);
  });
});

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const res = await request(app).post('/api/events').set(auth(adminToken)).send(validEvent());

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(Number),
      code: 'ROCK-2030',
      name: 'Rock Night',
      venue: 'Arena One',
      category: 'concert',
      dateTime: FUTURE_DATE,
      ticketPrice: 49.5,
      seatsAvailable: 100,
    });
  });

  it('forbids a normal user with 403', async () => {
    const res = await request(app).post('/api/events').set(auth(userToken)).send(validEvent());
    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code with 409 and a clear message', async () => {
    await request(app).post('/api/events').set(auth(adminToken)).send(validEvent()).expect(201);
    const res = await request(app).post('/api/events').set(auth(adminToken)).send(validEvent({ name: 'Other' }));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('An event with code "ROCK-2030" already exists');
  });

  it('treats event codes case-insensitively and stores them in upper case', async () => {
    await request(app).post('/api/events').set(auth(adminToken)).send(validEvent()).expect(201);
    const res = await request(app).post('/api/events').set(auth(adminToken)).send(validEvent({ code: 'rock-2030' }));

    expect(res.status).toBe(409);
  });

  it.each([
    ['missing name', { name: undefined }],
    ['unknown category', { category: 'circus' }],
    ['invalid date', { dateTime: 'next friday' }],
    ['a date in the past', { dateTime: PAST_DATE }],
    ['negative price', { ticketPrice: -1 }],
    ['fractional seats', { seatsAvailable: 10.5 }],
    ['negative seats', { seatsAvailable: -5 }],
    ['blank code', { code: '   ' }],
  ])('rejects %s with 400', async (_label, overrides) => {
    const res = await request(app).post('/api/events').set(auth(adminToken)).send(validEvent(overrides));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    await insertEvent({ code: 'LATER', dateTime: '2031-01-01T10:00:00Z' });
    await insertEvent({ code: 'PAST', dateTime: PAST_DATE });
    await insertEvent({ code: 'SOONER', dateTime: '2030-01-01T10:00:00Z' });

    const res = await request(app).get('/api/events').set(auth(userToken));

    expect(res.status).toBe(200);
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['SOONER', 'LATER']);
  });
});

describe('GET /api/events/:id', () => {
  it('returns a single event', async () => {
    const id = await insertEvent();
    const res = await request(app).get(`/api/events/${id}`).set(auth(userToken));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe('ROCK-2030');
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(app).get('/api/events/9999').set(auth(userToken));
    expect(res.status).toBe(404);
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await request(app).get('/api/events/abc').set(auth(userToken));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await insertEvent({ code: 'JAZZ', name: 'Jazz Evening', venue: 'Blue Hall', category: 'concert', dateTime: '2030-03-01T19:00:00Z', ticketPrice: 30 });
    await insertEvent({ code: 'TECH', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference', dateTime: '2030-05-10T09:00:00Z', ticketPrice: 200 });
    await insertEvent({ code: 'FOOT', name: 'Football Final', venue: 'City Stadium', category: 'sports', dateTime: '2030-08-20T15:00:00Z', ticketPrice: 80 });
    await insertEvent({ code: 'OLD-JAZZ', name: 'Jazz Classics', venue: 'Blue Hall', category: 'concert', dateTime: PAST_DATE, ticketPrice: 25 });
  });

  const search = (query: Record<string, string>) =>
    request(app).get('/api/events/search').query(query).set(auth(userToken));
  const codes = (res: request.Response) => res.body.map((e: { code: string }) => e.code);

  it('matches part of the name, ignoring case', async () => {
    expect(codes(await search({ name: 'jAzZ' }))).toEqual(['JAZZ']);
  });

  it('filters by venue', async () => {
    expect(codes(await search({ venue: 'stadium' }))).toEqual(['FOOT']);
  });

  it('filters by category', async () => {
    expect(codes(await search({ category: 'conference' }))).toEqual(['TECH']);
  });

  it('filters by date range (inclusive)', async () => {
    const res = await search({ dateFrom: '2030-03-01T19:00:00Z', dateTo: '2030-05-31T23:59:59Z' });
    expect(codes(res)).toEqual(['JAZZ', 'TECH']);
  });

  it('filters by price range (inclusive)', async () => {
    expect(codes(await search({ minPrice: '30', maxPrice: '80' }))).toEqual(['JAZZ', 'FOOT']);
  });

  it('combines filters', async () => {
    expect(codes(await search({ category: 'concert', maxPrice: '29' }))).toEqual([]);
    expect(codes(await search({ venue: 'hall', minPrice: '30' }))).toEqual(['JAZZ']);
  });

  it('never returns past events', async () => {
    expect(codes(await search({ venue: 'Blue Hall' }))).toEqual(['JAZZ']);
  });

  it('returns every upcoming event when no filters are given', async () => {
    expect(codes(await search({}))).toEqual(['JAZZ', 'TECH', 'FOOT']);
  });

  it.each([
    ['an unknown category', { category: 'circus' }],
    ['a non-numeric price', { minPrice: 'cheap' }],
    ['a min price above the max price', { minPrice: '100', maxPrice: '10' }],
    ['an invalid date', { dateFrom: 'tomorrow' }],
    ['a start date after the end date', { dateFrom: '2030-12-01', dateTo: '2030-01-01' }],
  ])('rejects %s with 400', async (_label, query) => {
    expect((await search(query)).status).toBe(400);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update some fields and keeps the rest', async () => {
    const id = await insertEvent();
    const res = await request(app).put(`/api/events/${id}`).set(auth(adminToken)).send({ name: 'Rock Night II', ticketPrice: 60 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, name: 'Rock Night II', ticketPrice: 60, venue: 'Arena One', code: 'ROCK-2030' });
  });

  it('allows an event to keep its own code', async () => {
    const id = await insertEvent();
    const res = await request(app).put(`/api/events/${id}`).set(auth(adminToken)).send({ code: 'ROCK-2030' });

    expect(res.status).toBe(200);
  });

  it("rejects changing to another event's code with 409", async () => {
    await insertEvent({ code: 'TAKEN' });
    const id = await insertEvent({ code: 'MINE' });
    const res = await request(app).put(`/api/events/${id}`).set(auth(adminToken)).send({ code: 'taken' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('An event with code "TAKEN" already exists');
  });

  it('forbids a normal user with 403', async () => {
    const id = await insertEvent();
    const res = await request(app).put(`/api/events/${id}`).set(auth(userToken)).send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(app).put('/api/events/9999').set(auth(adminToken)).send({ name: 'Ghost' });
    expect(res.status).toBe(404);
  });

  it('rejects invalid fields and an empty update with 400', async () => {
    const id = await insertEvent();
    expect((await request(app).put(`/api/events/${id}`).set(auth(adminToken)).send({ seatsAvailable: -1 })).status).toBe(400);
    expect((await request(app).put(`/api/events/${id}`).set(auth(adminToken)).send({})).status).toBe(400);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const id = await insertEvent();

    const res = await request(app).delete(`/api/events/${id}`).set(auth(adminToken));
    expect(res.status).toBe(204);
    expect((await request(app).get(`/api/events/${id}`).set(auth(adminToken))).status).toBe(404);
  });

  it('forbids a normal user with 403', async () => {
    const id = await insertEvent();
    expect((await request(app).delete(`/api/events/${id}`).set(auth(userToken))).status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await request(app).delete('/api/events/9999').set(auth(adminToken))).status).toBe(404);
  });
});
