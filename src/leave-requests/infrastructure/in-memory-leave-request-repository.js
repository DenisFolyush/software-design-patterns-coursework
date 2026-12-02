export class InMemoryLeaveRequestRepository {
  constructor() {
    this.leaveRequestsById = new Map();
  }

  async save(leaveRequest) {
    this.leaveRequestsById.set(leaveRequest.id, leaveRequest);
  }

  async findById(id) {
    return this.leaveRequestsById.get(id) ?? null;
  }

  async findAll({ employeeId, status }) {
    let leaveRequests = [...this.leaveRequestsById.values()];

    if (employeeId) {
      leaveRequests = leaveRequests.filter((leaveRequest) => leaveRequest.employeeId === employeeId);
    }

    if (status) {
      leaveRequests = leaveRequests.filter((leaveRequest) => leaveRequest.status === status);
    }

    return leaveRequests;
  }
}
