import bcrypt from 'bcryptjs';
import { ConflictError, UnauthorizedError } from '../errors';
import { LoginInput, RegisterInput } from './authSchemas';
import { TokenService } from './tokenService';
import { Role, User, UserRepository } from './userRepository';

/** A user as returned by the API: never includes the password hash. */
export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

const BCRYPT_ROUNDS = 10;
const INVALID_CREDENTIALS = 'Invalid email or password';

function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
    private readonly adminEmails: string[],
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError('This email is already registered');
    }

    const role: Role = this.adminEmails.includes(input.email) ? 'ADMIN' : 'USER';
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const user = await this.users.create({ name: input.name, email: input.email, passwordHash, role });

    return { user: toPublicUser(user), token: this.tokens.sign(user) };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    // Same message for unknown email and wrong password, so attackers cannot probe for accounts.
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }
    return { user: toPublicUser(user), token: this.tokens.sign(user) };
  }
}
