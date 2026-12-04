import { TABLES } from './database.js';

export class SqliteRepository {
  constructor(database, table) {
    if (!TABLES.includes(table)) throw new Error('Unknown repository table');
    this.database = database;
    this.table = table;
  }

  async save(record) {
    this.database.prepare(`INSERT INTO ${this.table}(id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data`)
      .run(record.id, JSON.stringify(record));
  }

  async findById(id) {
    const row = this.database.prepare(`SELECT data FROM ${this.table} WHERE id = ?`).get(id);
    return row ? JSON.parse(row.data) : null;
  }

  async findAll({ employeeId, status } = {}) {
    const rows = this.database.prepare(`SELECT data FROM ${this.table} ORDER BY rowid`).all().map((row) => JSON.parse(row.data));
    return rows.filter((row) => (!employeeId || row.employeeId === employeeId) && (!status || row.status === status));
  }

  async findByEmail(email) {
    return (await this.findAll()).find((row) => row.email === email) ?? null;
  }

  async findByName(name) {
    return (await this.findAll()).find((row) => row.name.toLowerCase() === name?.toLowerCase()) ?? null;
  }

  async findByEmployeeAndDate(employeeId, workDate) {
    return (await this.findAll({ employeeId })).find((row) => row.workDate === workDate) ?? null;
  }

  async deleteById(id) {
    return this.database.prepare(`DELETE FROM ${this.table} WHERE id = ?`).run(id).changes > 0;
  }
}
