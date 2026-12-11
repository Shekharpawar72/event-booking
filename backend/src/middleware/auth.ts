import { RequestHandler } from 'express';
import { AuthUser, TokenService } from '../auth/tokenService';
import { ForbiddenError, UnauthorizedError } from '../errors';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `authenticate` for every protected route. */
    user?: AuthUser;
  }
}

/** Requires a valid `Authorization: Bearer <jwt>` header and attaches the caller to `req.user`. */
export function authenticate(tokens: TokenService): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedError('Authentication required: send a Bearer token');
    }
    req.user = tokens.verify(token);
    next();
  };
}

/** Must run after `authenticate`. Allows only ADMIN users through. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'ADMIN') {
    throw new ForbiddenError('Only admins can do this');
  }
  next();
};

/** Returns the authenticated caller. Only call on routes protected by `authenticate`. */
export function currentUser(req: { user?: AuthUser }): AuthUser {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}
