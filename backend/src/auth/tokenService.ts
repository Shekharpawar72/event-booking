import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors';
import { Role } from './userRepository';

/** What we know about the caller once their token is verified. */
export interface AuthUser {
  id: number;
  role: Role;
}

/** Issues and verifies JWTs. The user id goes in `sub`, the role in a custom claim. */
export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  sign(user: AuthUser): string {
    return jwt.sign({ role: user.role }, this.secret, {
      subject: String(user.id),
      expiresIn: this.expiresIn as jwt.SignOptions['expiresIn'],
    });
  }

  verify(token: string): AuthUser {
    try {
      const payload = jwt.verify(token, this.secret) as jwt.JwtPayload;
      const id = Number(payload.sub);
      if (!Number.isInteger(id) || (payload.role !== 'USER' && payload.role !== 'ADMIN')) {
        throw new Error('Malformed token payload');
      }
      return { id, role: payload.role };
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
  }
}
