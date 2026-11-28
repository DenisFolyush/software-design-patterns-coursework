import { Department } from './department.js';
import { DepartmentValidationError } from './department-errors.js';

export function createDepartment({ id, name }) {
  if (typeof name !== 'string' || name.trim() === '') {
    throw new DepartmentValidationError('name is required');
  }

  return new Department({ id, name: name.trim() });
}
