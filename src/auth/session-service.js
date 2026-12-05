import { createHash, randomBytes } from 'node:crypto';
import { AuthError } from './auth-error.js';
import { verifyPassword } from './passwords.js';
import { publicUser } from './user-service.js';

const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export class SessionService {
  constructor(store, clock = () => Date.now()) {
    this.store = store;
    this.clock = clock;
    this.attempts = new Map();
  }

  async login(input) {
    if (typeof input?.email !== 'string' || typeof input?.password !== 'string' || input.password.length > 128 || input.email.length > 254) {
      throw new AuthError('invalid credentials', 401);
    }
    const email = input.email.trim().toLowerCase();
    const now = this.clock();
    for (const [key, value] of this.attempts) if (value.until <= now) this.attempts.delete(key);
    const attempts = this.attempts.get(email) ?? { count: 0, until: now + 15 * 60000 };
    if (attempts.count >= 5 || (!this.attempts.has(email) && this.attempts.size >= 5000)) throw new AuthError('too many login attempts; try again later', 429);
    attempts.count += 1;
    this.attempts.set(email, attempts);
    const user = this.store.findUser(email);
    const valid = await verifyPassword(input.password, user?.password_hash ?? dummyHash);
    if (!user || !valid) throw new AuthError('invalid credentials', 401);
    this.attempts.delete(email);
    const token = randomBytes(32).toString('hex');
    const expiresAt = this.clock() + 8 * 60 * 60000;
    this.store.prune(this.clock());
    this.store.saveSession(tokenHash(token), user.id, expiresAt);
    return { token, expiresAt: new Date(expiresAt).toISOString(), user: publicUser(user) };
  }

  authenticate(header) {
    const token = typeof header === 'string' ? header.match(/^Bearer ([a-f0-9]{64})$/)?.[1] : undefined;
    if (!token) throw new AuthError('authentication required', 401);
    const user = this.store.session(tokenHash(token), this.clock());
    if (!user) throw new AuthError('session expired or invalid', 401);
    return { user: publicUser(user), hash: tokenHash(token) };
  }

  logout(hash) { this.store.revoke(hash); }
}
