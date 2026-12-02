export class InMemoryVacancyRepository {
  constructor() {
    this.vacanciesById = new Map();
  }

  async save(vacancy) {
    this.vacanciesById.set(vacancy.id, vacancy);
  }

  async findById(id) {
    return this.vacanciesById.get(id) ?? null;
  }

  async findAll() {
    return [...this.vacanciesById.values()];
  }
}
