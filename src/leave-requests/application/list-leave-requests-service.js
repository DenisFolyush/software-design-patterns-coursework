export class ListLeaveRequestsService {
  constructor(leaveRequestRepository) {
    this.leaveRequestRepository = leaveRequestRepository;
  }

  async execute(employeeId) {
    return this.leaveRequestRepository.findAll(employeeId);
  }
}
