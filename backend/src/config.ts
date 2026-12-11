import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/** Central, typed access to environment configuration. */
export const config = {
  get port(): number {
    return Number(process.env.PORT ?? 4000);
  },
  get databaseUrl(): string {
    return process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/event_booking';
  },
  get jwtSecret(): string {
    return process.env.JWT_SECRET ?? 'dev-secret';
  },
  get jwtExpiresIn(): string {
    return process.env.JWT_EXPIRES_IN ?? '1d';
  },
  /** Emails that receive the ADMIN role on registration. Users can never choose their own role. */
  get adminEmails(): string[] {
    return (process.env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  },
  get corsOrigin(): string {
    return process.env.CORS_ORIGIN ?? '*';
  },
};
