export class InMemoryDepartmentRepository {
  constructor() {
    this.departmentsById = new Map();
    this.departmentsByName = new Map();
  }

  async findByName(name) {
    return this.departmentsByName.get(name?.toLowerCase()) ?? null;
  }

  async findById(id) {
    return this.departmentsById.get(id) ?? null;
  }

  async findAll() {
    return [...this.departmentsById.values()];
  }

  async save(department) {
    this.departmentsById.set(department.id, department);
    this.departmentsByName.set(department.name.toLowerCase(), department);
  }
}
