export class ListDepartmentsService {
  constructor(departmentRepository) {
    this.departmentRepository = departmentRepository;
  }

  async execute() {
    return this.departmentRepository.findAll();
  }
}
