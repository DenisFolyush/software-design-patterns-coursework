export class InMemoryLeaveRequestRepository {
  constructor() {
    this.leaveRequestsById = new Map();
  }

  async save(leaveRequest) {
    this.leaveRequestsById.set(leaveRequest.id, leaveRequest);
  }

  async findAll(employeeId) {
    const leaveRequests = [...this.leaveRequestsById.values()];

    if (!employeeId) {
      return leaveRequests;
    }

    return leaveRequests.filter((leaveRequest) => leaveRequest.employeeId === employeeId);
  }
}
