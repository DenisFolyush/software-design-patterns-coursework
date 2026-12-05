import { randomUUID } from 'node:crypto';
import { DepartmentNotFoundError } from '../../departments/domain/department-errors.js';
import { createEmployee } from '../domain/create-employee.js';
import { DuplicateEmployeeEmailError } from '../domain/employee-errors.js';

export class CreateEmployeeService {
  constructor(employeeRepository, departmentRepository) {
    this.employeeRepository = employeeRepository;
    this.departmentRepository = departmentRepository;
  }

  async execute(input) {
    const employee = createEmployee({ ...input, id: randomUUID() });
    const existingEmployee = await this.employeeRepository.findByEmail(employee.email);

    if (existingEmployee) {
      throw new DuplicateEmployeeEmailError('email is already in use');
    }

    const department = await this.departmentRepository.findById(employee.departmentId);

    if (!department) {
      throw new DepartmentNotFoundError('department not found');
    }

    await this.employeeRepository.save(employee);
    return employee;
  }
}
