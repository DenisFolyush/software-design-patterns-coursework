import { randomUUID } from 'node:crypto';
import { createLeaveRequest } from '../domain/create-leave-request.js';
import { EmployeeNotFoundError } from '../../employees/domain/employee-errors.js';

export class SubmitLeaveRequestService {
  constructor(leaveRequestRepository, employeeRepository) {
    this.leaveRequestRepository = leaveRequestRepository;
    this.employeeRepository = employeeRepository;
  }

  async execute(input) {
    const leaveRequest = createLeaveRequest({ id: randomUUID(), ...input });
    const employee = await this.employeeRepository.findById(leaveRequest.employeeId);

    if (!employee) {
      throw new EmployeeNotFoundError('employee not found');
    }

    await this.leaveRequestRepository.save(leaveRequest);
    return leaveRequest;
  }
}
