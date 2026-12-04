import { randomUUID } from 'node:crypto';
import { AuthError } from './auth-error.js';
import { hashPassword } from './passwords.js';

export function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role, employeeId: user.employee_id };
}

export class UserService {
  constructor(store) { this.store = store; }

  async create(input, bootstrap = false) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new AuthError('user must be an object');
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError('email must be valid');
    if (typeof input.password !== 'string' || input.password.length < 12 || input.password.length > 128) {
      throw new AuthError('password must contain 12 to 128 characters');
    }
    if (!['admin', 'hr', 'employee'].includes(input.role)) throw new AuthError('invalid role');
    if (input.role === 'employee') {
      if (typeof input.employeeId !== 'string' || !this.store.employeeExists(input.employeeId)) throw new AuthError('existing employeeId is required');
    } else if (input.employeeId !== undefined && input.employeeId !== null) throw new AuthError('only employee accounts may have employeeId');
    if (bootstrap && input.role !== 'admin') throw new AuthError('first account must be admin');
    const user = { id: randomUUID(), email, role: input.role, employee_id: input.employeeId ?? null, password_hash: await hashPassword(input.password) };
    try {
      if (bootstrap) {
        this.store.database.exec('BEGIN IMMEDIATE');
        try {
          if (this.store.userCount()) throw new AuthError('bootstrap is only allowed for an empty user store', 409);
          this.store.createUser(user);
          this.store.database.exec('COMMIT');
        } catch (error) { this.store.database.exec('ROLLBACK'); throw error; }
      } else this.store.createUser(user);
    } catch (error) {
      if (/UNIQUE constraint failed/.test(error.message)) throw new AuthError('email or employee account already exists', 409);
      throw error;
    }
    return publicUser(user);
  }
}
