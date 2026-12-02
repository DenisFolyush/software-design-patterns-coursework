export class InMemoryVacancyRepository {
  constructor() {
    this.vacanciesById = new Map();
  }

  async save(vacancy) {
    this.vacanciesById.set(vacancy.id, vacancy);
  }

  async findAll() {
    return [...this.vacanciesById.values()];
  }
}
