import { createEmployee } from '../domain/create-employee.js';
import {
  EmployeeEmailConflictError,
  EmployeeNotFoundError
} from '../domain/employee-errors.js';

export class UpdateEmployeeService {
  constructor(employeeRepository) {
    this.employeeRepository = employeeRepository;
  }

  async execute(id, input) {
    const existingEmployee = await this.employeeRepository.findById(id);

    if (!existingEmployee) {
      throw new EmployeeNotFoundError('employee not found');
    }

    const employee = createEmployee({ id, ...input });
    const employeeWithEmail = await this.employeeRepository.findByEmail(employee.email);

    if (employeeWithEmail && employeeWithEmail.id !== id) {
      throw new EmployeeEmailConflictError('email is already in use');
    }

    await this.employeeRepository.save(employee);
    return employee;
  }
}
