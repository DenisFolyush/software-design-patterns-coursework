export class WorkSchedule {
  constructor({ id, employeeId, workDays, startTime, endTime }) {
    this.id = id;
    this.employeeId = employeeId;
    this.workDays = workDays;
    this.startTime = startTime;
    this.endTime = endTime;
    Object.freeze(this);
  }
}
