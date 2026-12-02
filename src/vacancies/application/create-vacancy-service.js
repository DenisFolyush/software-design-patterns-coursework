import { randomUUID } from 'node:crypto';
import { DepartmentNotFoundError } from '../../departments/domain/department-errors.js';
import { createVacancy } from '../domain/create-vacancy.js';

export class CreateVacancyService {
  constructor(vacancyRepository, departmentRepository) {
    this.vacancyRepository = vacancyRepository;
    this.departmentRepository = departmentRepository;
  }

  async execute(input) {
    const vacancy = createVacancy({ id: randomUUID(), ...input });
    const department = await this.departmentRepository.findById(vacancy.departmentId);

    if (!department) {
      throw new DepartmentNotFoundError('department not found');
    }

    await this.vacancyRepository.save(vacancy);
    return vacancy;
  }
}
