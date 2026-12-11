import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/db/pool';
import { ADMIN, ALICE, resetDatabase } from './helpers';

const app = createApp();

beforeEach(resetDatabase);
afterAll(closePool);

describe('POST /api/auth/register', () => {
  it('creates a user and returns it without the password', async () => {
    const res = await request(app).post('/api/auth/register').send(ALICE);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ id: expect.any(Number), name: 'Alice', email: 'alice@test.com', role: 'USER' });
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('stores a hashed password, never the plain text', async () => {
    await request(app).post('/api/auth/register').send(ALICE).expect(201);

    const { rows } = await getPool().query('SELECT password_hash FROM users WHERE email = $1', [ALICE.email]);
    expect(rows[0].password_hash).not.toBe(ALICE.password);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('normalises the email to lower case', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...ALICE, email: 'Alice@Test.COM' });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('alice@test.com');
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(ALICE).expect(201);
    const res = await request(app).post('/api/auth/register').send({ ...ALICE, email: 'ALICE@test.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already registered/i);
  });

  it.each([
    ['missing name', { email: 'x@test.com', password: 'secret-123' }],
    ['invalid email', { name: 'X', email: 'not-an-email', password: 'secret-123' }],
    ['short password', { name: 'X', email: 'x@test.com', password: '123' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await request(app).post('/api/auth/register').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('ignores a role sent by the client, so users cannot make themselves admin', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...ALICE, role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');
  });

  it('gives the ADMIN role to emails listed in ADMIN_EMAILS', async () => {
    const res = await request(app).post('/api/auth/register').send(ADMIN);

    expect(res.body.user.role).toBe('ADMIN');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(ALICE).expect(201);
  });

  it('returns a JWT carrying the user id and role', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ALICE.email, password: ALICE.password });

    expect(res.status).toBe(200);
    const payload = jwt.verify(res.body.token, 'test-secret') as jwt.JwtPayload;
    expect(payload.sub).toBe(String(res.body.user.id));
    expect(payload.role).toBe('USER');
  });

  it('accepts the email in any case', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ALICE@TEST.COM', password: ALICE.password });

    expect(res.status).toBe(200);
  });

  it('rejects a wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ALICE.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });

  it('rejects an unknown email with the same 401 message', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nobody@test.com', password: 'whatever-123' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });

  it('rejects a missing password with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ALICE.email });

    expect(res.status).toBe(400);
  });
});
