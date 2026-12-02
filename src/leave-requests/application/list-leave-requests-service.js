import { LeaveRequestValidationError } from '../domain/leave-request-errors.js';

const LEAVE_REQUEST_STATUSES = new Set(['pending', 'approved', 'rejected']);

export class ListLeaveRequestsService {
  constructor(leaveRequestRepository) {
    this.leaveRequestRepository = leaveRequestRepository;
  }

  async execute({ employeeId, status }) {
    if (status && !LEAVE_REQUEST_STATUSES.has(status)) {
      throw new LeaveRequestValidationError('status must be pending, approved, or rejected');
    }

    return this.leaveRequestRepository.findAll({ employeeId, status });
  }
}
