import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { closePool } from '../src/db/pool';
import { ALICE, resetDatabase } from './helpers';

const app = createApp();

beforeEach(resetDatabase);
afterAll(closePool);

describe('error handling', () => {
  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: 'Route GET /api/nope not found' });
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "a@b.com",');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });

  it('lists every invalid field in error details', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad' });

    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'email' }),
        expect.objectContaining({ field: 'password' }),
      ]),
    );
  });

  it('returns 409, not 500, when the same email registers twice at the same time', async () => {
    const results = await Promise.all([1, 2, 3].map(() => request(app).post('/api/auth/register').send(ALICE)));

    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });

  it('rejects a correctly signed token with an invalid payload', async () => {
    const token = jwt.sign({ role: 'SUPERUSER' }, 'test-secret', { subject: '1' });
    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const token = jwt.sign({ role: 'USER' }, 'test-secret', { subject: '1', expiresIn: -10 });
    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });
});
