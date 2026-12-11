import bcrypt from 'bcryptjs';
import { migrate } from './migrate';
import { closePool, getPool } from './pool';

/**
 * Loads demo data: an admin, a normal user and a set of upcoming events.
 * Safe to re-run: existing users and event codes are left alone.
 */
async function seed(): Promise<void> {
  await migrate();
  const db = getPool();
  const hash = (password: string) => bcrypt.hash(password, 10);

  await db.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES
       ('Demo Admin', 'admin@example.com', $1, 'ADMIN'),
       ('Demo User', 'user@example.com', $2, 'USER')
     ON CONFLICT (email) DO NOTHING`,
    [await hash('admin12345'), await hash('user12345')],
  );

  const day = 24 * 60 * 60 * 1000;
  const at = (daysFromNow: number, hour: number) => {
    const d = new Date(Date.now() + daysFromNow * day);
    d.setUTCHours(hour, 0, 0, 0);
    return d;
  };

  const events: [string, string, string, string, Date, number, number][] = [
    ['NEON-NIGHTS', 'Neon Nights Live', 'Phoenix Arena, Mumbai', 'concert', at(9, 14), 1499, 240],
    ['DEVCON-26', 'DevCon India', 'Bangalore International Exhibition Centre', 'conference', at(16, 4), 3999, 500],
    ['DERBY-FINAL', 'City Derby Final', 'Salt Lake Stadium, Kolkata', 'sports', at(21, 13), 899, 1200],
    ['HAMLET-REP', 'Hamlet: Repertory Season', 'Prithvi Theatre, Mumbai', 'theatre', at(5, 13), 650, 4],
    ['JAZZ-MONSOON', 'Monsoon Jazz Sessions', 'Blue Frog, Pune', 'concert', at(12, 15), 1200, 0],
    ['AI-SUMMIT', 'Applied AI Summit', 'HICC, Hyderabad', 'conference', at(30, 4), 5499, 350],
    ['T20-CLASH', 'T20 Super Clash', 'Wankhede Stadium, Mumbai', 'sports', at(40, 13), 2200, 3000],
    ['IMPROV-NIGHT', 'Improv Comedy Night', 'Ranga Shankara, Bangalore', 'theatre', at(3, 14), 499, 80],
  ];

  for (const e of events) {
    await db.query(
      `INSERT INTO events (code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (code) DO NOTHING`,
      e,
    );
  }
}

seed()
  .then(() => console.log('Seeded demo data. Admin: admin@example.com / admin12345, User: user@example.com / user12345'))
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(closePool);
