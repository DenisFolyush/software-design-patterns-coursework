export class InMemoryWorkScheduleRepository {
  constructor() {
    this.workSchedulesById = new Map();
  }

  async save(workSchedule) {
    this.workSchedulesById.set(workSchedule.id, workSchedule);
  }

  async findAll() { return [...this.workSchedulesById.values()]; }
}
