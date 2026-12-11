import { DatabaseError } from 'pg';
import { Queryable } from '../db/pool';
import { ConflictError } from '../errors';

export const EMAIL_TAKEN = 'This email is already registered';

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

/** Data access for users. The only place that knows the `users` table layout. */
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  create(user: NewUser): Promise<User>;
}

const COLUMNS = 'id, name, email, password_hash AS "passwordHash", role';

export class PgUserRepository implements UserRepository {
  constructor(private readonly db: Queryable) {}

  async findByEmail(email: string): Promise<User | null> {
    const { rows } = await this.db.query(`SELECT ${COLUMNS} FROM users WHERE email = $1`, [email]);
    return rows[0] ?? null;
  }

  async create(user: NewUser): Promise<User> {
    try {
      const { rows } = await this.db.query(
        `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
        [user.name, user.email, user.passwordHash, user.role],
      );
      return rows[0];
    } catch (error) {
      // Two simultaneous sign-ups with the same email: the unique constraint is the final word.
      if (error instanceof DatabaseError && error.code === '23505') {
        throw new ConflictError(EMAIL_TAKEN);
      }
      throw error;
    }
  }
}
