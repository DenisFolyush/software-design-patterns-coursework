export class AuthStore {
  constructor(database) {
    this.database = database;
  }

  findUser(email) {
    return this.database.prepare('SELECT * FROM users WHERE email = ?').get(email) ?? null;
  }

  createUser(user) {
    this.database.prepare('INSERT INTO users(id, email, password_hash, role, employee_id) VALUES (?, ?, ?, ?, ?)')
      .run(user.id, user.email, user.password_hash, user.role, user.employee_id);
  }

  employeeExists(id) {
    return Boolean(this.database.prepare('SELECT id FROM employees WHERE id = ?').get(id));
  }

  userCount() {
    return this.database.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  }

  saveSession(hash, userId, expiresAt) {
    this.database.prepare('INSERT INTO sessions(token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(hash, userId, expiresAt);
  }

  session(hash, now) {
    return this.database.prepare(`SELECT users.id, users.email, users.role, users.employee_id FROM sessions
      JOIN users ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?`).get(hash, now) ?? null;
  }

  revoke(hash) {
    this.database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash);
  }

  prune(now) {
    this.database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  }
}
