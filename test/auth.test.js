import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/persistence/database.js';
import { AuthStore } from '../src/auth/auth-store.js';
import { UserService } from '../src/auth/user-service.js';
import { verifyPassword } from '../src/auth/passwords.js';
import { SessionService } from '../src/auth/session-service.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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

test('sessions expire, revoke and never store raw bearer tokens', async () => {
  const database = openDatabase();
  try {
    const store = new AuthStore(database);
    await new UserService(store).create({ email: 'hr@example.com', password: 'strong-password-123', role: 'hr' });
    let now = Date.now();
    const sessions = new SessionService(store, () => now);
    const login = await sessions.login({ email: 'hr@example.com', password: 'strong-password-123' });
    const identity = sessions.authenticate(`Bearer ${login.token}`);
    assert.equal(identity.user.role, 'hr');
    assert.notEqual(database.prepare('SELECT token_hash FROM sessions').get().token_hash, login.token);
    sessions.logout(identity.hash);
    assert.throws(() => sessions.authenticate(`Bearer ${login.token}`), { status: 401 });
    const next = await sessions.login({ email: 'hr@example.com', password: 'strong-password-123' });
    now += 8 * 60 * 60000;
    assert.throws(() => sessions.authenticate(`Bearer ${next.token}`), { status: 401 });
    for (let i = 0; i < 5; i++) await assert.rejects(() => sessions.login({ email: 'hr@example.com', password: 'wrong' }), { status: 401 });
    await assert.rejects(() => sessions.login({ email: 'hr@example.com', password: 'wrong' }), { status: 429 });
  } finally { database.close(); }
});

test('migration upgrades a v1 database and sessions survive reopening', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'hrms-auth-'));
  const path = join(directory, 'test.sqlite');
  let database = openDatabase(path);
  try {
    // Reconstruct the previous schema to exercise upgrade, not just fresh creation.
    database.exec('DROP TABLE sessions; DROP TABLE users; DELETE FROM schema_migrations WHERE version = 2;');
    database.prepare('INSERT INTO departments(id, data) VALUES (?, ?)').run('d', '{"id":"d","name":"HR"}');
    database.close();
    database = openDatabase(path);
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM departments').get().count, 1);
    let store = new AuthStore(database);
    await new UserService(store).create({ email: 'admin@example.com', password: 'strong-password-123', role: 'admin' }, true);
    const login = await new SessionService(store).login({ email: 'admin@example.com', password: 'strong-password-123' });
    database.close();
    database = openDatabase(path);
    store = new AuthStore(database);
    const sessions = new SessionService(store);
    const identity = sessions.authenticate(`Bearer ${login.token}`);
    assert.equal(identity.user.role, 'admin');
    sessions.logout(identity.hash);
    assert.throws(() => sessions.authenticate(`Bearer ${login.token}`), { status: 401 });
  } finally {
    database.close();
    rmSync(directory, { recursive: true });
  }
});
