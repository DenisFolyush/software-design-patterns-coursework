import { EmployeeNotFoundError } from '../domain/employee-errors.js';

export class DeleteEmployeeService {
  constructor(employeeRepository) {
    this.employeeRepository = employeeRepository;
  }

  async execute(id) {
    const employee = await this.employeeRepository.findById(id);

    if (!employee) {
      throw new EmployeeNotFoundError('employee not found');
    }

    await this.employeeRepository.deleteById(id);
  }
}
