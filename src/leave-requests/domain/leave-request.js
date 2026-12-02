export class LeaveRequest {
  constructor({ id, employeeId, leaveType, startDate, endDate, status }) {
    this.id = id;
    this.employeeId = employeeId;
    this.leaveType = leaveType;
    this.startDate = startDate;
    this.endDate = endDate;
    this.status = status;
    Object.freeze(this);
  }
}
