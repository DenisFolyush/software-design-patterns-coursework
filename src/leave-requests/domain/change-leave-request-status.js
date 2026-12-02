import { LeaveRequest } from './leave-request.js';
import { LeaveRequestStateError } from './leave-request-errors.js';

class PendingLeaveRequestStatus {
  transition(leaveRequest, decision) {
    if (decision !== 'approve' && decision !== 'reject') {
      throw new LeaveRequestStateError('leave request decision is invalid');
    }

    return new LeaveRequest({
      ...leaveRequest,
      status: decision === 'approve' ? 'approved' : 'rejected'
    });
  }
}

class FinalLeaveRequestStatus {
  transition() {
    throw new LeaveRequestStateError('leave request has already been decided');
  }
}

function statusFor(status) {
  if (status === 'pending') {
    return new PendingLeaveRequestStatus();
  }

  return new FinalLeaveRequestStatus();
}

export function changeLeaveRequestStatus(leaveRequest, decision) {
  return statusFor(leaveRequest.status).transition(leaveRequest, decision);
}
