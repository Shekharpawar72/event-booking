// Runs before every test file: point the app at the dedicated test database.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? 'postgres://postgres:postgres@localhost:5432/event_booking_test';
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAILS = 'admin@test.com';
