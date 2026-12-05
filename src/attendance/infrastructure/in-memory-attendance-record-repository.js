export class InMemoryAttendanceRecordRepository {
  constructor() {
    this.recordsById = new Map();
    this.recordsByEmployeeAndDate = new Map();
  }

  async findByEmployeeAndDate(employeeId, workDate) {
    return this.recordsByEmployeeAndDate.get(`${employeeId}:${workDate}`) ?? null;
  }

  async findById(id) {
    return this.recordsById.get(id) ?? null;
  }

  async findAll() { return [...this.recordsById.values()]; }

  async save(attendanceRecord) {
    this.recordsById.set(attendanceRecord.id, attendanceRecord);
    this.recordsByEmployeeAndDate.set(
      `${attendanceRecord.employeeId}:${attendanceRecord.workDate}`,
      attendanceRecord
    );
  }
}
