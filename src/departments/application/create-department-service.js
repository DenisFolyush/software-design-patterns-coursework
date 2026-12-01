import { randomUUID } from 'node:crypto';
import { createDepartment } from '../domain/create-department.js';
import { DuplicateDepartmentNameError } from '../domain/department-errors.js';

export class CreateDepartmentService {
  constructor(departmentRepository) {
    this.departmentRepository = departmentRepository;
  }

  async execute(input) {
    const name = typeof input?.name === 'string' ? input.name.trim() : input?.name;
    const existingDepartment = await this.departmentRepository.findByName(name);

    if (existingDepartment) {
      throw new DuplicateDepartmentNameError('department name is already in use');
    }

    const department = createDepartment({ id: randomUUID(), ...input });
    await this.departmentRepository.save(department);
    return department;
  }
}
