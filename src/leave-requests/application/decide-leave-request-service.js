import { changeLeaveRequestStatus } from '../domain/change-leave-request-status.js';
import { LeaveRequestNotFoundError } from '../domain/leave-request-errors.js';

export class DecideLeaveRequestService {
  constructor(leaveRequestRepository) {
    this.leaveRequestRepository = leaveRequestRepository;
  }

  async execute(id, decision) {
    const leaveRequest = await this.leaveRequestRepository.findById(id);

    if (!leaveRequest) {
      throw new LeaveRequestNotFoundError('leave request not found');
    }

    const decidedLeaveRequest = changeLeaveRequestStatus(leaveRequest, decision);
    await this.leaveRequestRepository.save(decidedLeaveRequest);
    return decidedLeaveRequest;
  }
}
