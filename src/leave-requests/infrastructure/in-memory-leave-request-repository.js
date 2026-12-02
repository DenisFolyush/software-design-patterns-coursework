export class InMemoryLeaveRequestRepository {
  constructor() {
    this.leaveRequestsById = new Map();
  }

  async save(leaveRequest) {
    this.leaveRequestsById.set(leaveRequest.id, leaveRequest);
  }
}
