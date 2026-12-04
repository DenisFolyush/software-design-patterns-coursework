// Default adapter keeps isolated service tests and handler instances in memory.
export class DocumentRepository {
  constructor() {
    this.records = new Map();
  }

  async save(record) {
    this.records.set(record.id, record);
  }

  async findById(id) {
    return this.records.get(id) ?? null;
  }

  async findAll({ employeeId } = {}) {
    return [...this.records.values()].filter((record) => !employeeId || record.employeeId === employeeId);
  }
}
