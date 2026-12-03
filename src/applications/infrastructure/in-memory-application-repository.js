export class InMemoryApplicationRepository {
  constructor() {
    this.applicationsById = new Map();
  }

  async save(application) {
    this.applicationsById.set(application.id, application);
  }
}
