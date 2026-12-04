import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/persistence/database.js';
import { AuthStore } from '../src/auth/auth-store.js';
import { UserService } from '../src/auth/user-service.js';
import { verifyPassword } from '../src/auth/passwords.js';

test('users store salted password hashes and bootstrap cannot overwrite accounts', async () => {
  const database = openDatabase();
  try {
    const store = new AuthStore(database);
    const users = new UserService(store);
    const user = await users.create({ email: 'ADMIN@example.com', password: 'strong-password-123', role: 'admin' }, true);
    assert.equal(user.email, 'admin@example.com');
    assert.equal(user.password_hash, undefined);
    const stored = store.findUser(user.email);
    assert.notEqual(stored.password_hash, 'strong-password-123');
    assert.equal(await verifyPassword('strong-password-123', stored.password_hash), true);
    assert.equal(await verifyPassword('wrong', stored.password_hash), false);
    await assert.rejects(() => users.create({ email: 'other@example.com', password: 'strong-password-123', role: 'admin' }, true), { status: 409 });
    await assert.rejects(() => users.create({ email: 'x@example.com', password: 'short', role: 'hr' }), { status: 400 });
    await assert.rejects(() => users.create({ email: 'x@example.com', password: 'strong-password-123', role: 'employee', employeeId: 'missing' }), { status: 400 });
  } finally { database.close(); }
});
