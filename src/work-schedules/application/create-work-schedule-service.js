import { randomUUID } from 'node:crypto';
import { EmployeeNotFoundError } from '../../employees/domain/employee-errors.js';
import { createWorkSchedule } from '../domain/create-work-schedule.js';

export class CreateWorkScheduleService {
  constructor(workScheduleRepository, employeeRepository) {
    this.workScheduleRepository = workScheduleRepository;
    this.employeeRepository = employeeRepository;
  }

  async execute(input) {
    const workSchedule = createWorkSchedule({ ...input, id: randomUUID() });
    const employee = await this.employeeRepository.findById(workSchedule.employeeId);

    if (!employee) {
      throw new EmployeeNotFoundError('employee not found');
    }

    await this.workScheduleRepository.save(workSchedule);
    return workSchedule;
  }
}
