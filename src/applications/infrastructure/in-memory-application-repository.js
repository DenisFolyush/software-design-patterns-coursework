export class InMemoryApplicationRepository {
  constructor() {
    this.applicationsById = new Map();
  }

  async save(application) {
    this.applicationsById.set(application.id, application);
  }

  async findById(id) {
    return this.applicationsById.get(id) ?? null;
  }

  async findAll() {
    return [...this.applicationsById.values()];
  }
}
