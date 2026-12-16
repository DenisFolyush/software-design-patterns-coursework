import { createEmployee } from '../domain/create-employee.js';
import { DepartmentNotFoundError } from '../../departments/domain/department-errors.js';
import {
  EmployeeEmailConflictError,
  EmployeeNotFoundError
} from '../domain/employee-errors.js';

export class UpdateEmployeeService {
  constructor(employeeRepository, departmentRepository) {
    this.employeeRepository = employeeRepository;
    this.departmentRepository = departmentRepository;
  }

  async execute(id, input) {
    const existingEmployee = await this.employeeRepository.findById(id);

    if (!existingEmployee) {
      throw new EmployeeNotFoundError('employee not found');
    }

    const employee = Object.freeze({
      ...createEmployee({ ...input, id }),
      ...(existingEmployee.employmentStatus ? {
        employmentStatus: existingEmployee.employmentStatus,
        employmentEffectiveDate: existingEmployee.employmentEffectiveDate
      } : {})
    });
    const department = await this.departmentRepository.findById(employee.departmentId);

    if (!department) {
      throw new DepartmentNotFoundError('department not found');
    }

    const employeeWithEmail = await this.employeeRepository.findByEmail(employee.email);

    if (employeeWithEmail && employeeWithEmail.id !== id) {
      throw new EmployeeEmailConflictError('email is already in use');
    }

    await this.employeeRepository.save(employee);
    return employee;
  }
}
