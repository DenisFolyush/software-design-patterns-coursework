export class AttendanceRecord {
  constructor({ id, employeeId, workDate, checkInTime, checkOutTime = null }) {
    this.id = id;
    this.employeeId = employeeId;
    this.workDate = workDate;
    this.checkInTime = checkInTime;
    this.checkOutTime = checkOutTime;
    Object.freeze(this);
  }
}
