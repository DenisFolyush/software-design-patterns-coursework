import { randomUUID } from 'node:crypto';
import { EmployeeNotFoundError } from '../../employees/domain/employee-errors.js';
import { createAttendanceRecord } from '../domain/create-attendance-record.js';
import { AttendanceRecordConflictError } from '../domain/attendance-errors.js';

export class CheckInService {
  constructor(attendanceRecordRepository, employeeRepository) {
    this.attendanceRecordRepository = attendanceRecordRepository;
    this.employeeRepository = employeeRepository;
  }

  async execute(input) {
    const attendanceRecord = createAttendanceRecord({ id: randomUUID(), ...input });
    const employee = await this.employeeRepository.findById(attendanceRecord.employeeId);

    if (!employee) {
      throw new EmployeeNotFoundError('employee not found');
    }

    const existingRecord = await this.attendanceRecordRepository.findByEmployeeAndDate(
      attendanceRecord.employeeId,
      attendanceRecord.workDate
    );

    if (existingRecord) {
      throw new AttendanceRecordConflictError('attendance record already exists for this work date');
    }

    await this.attendanceRecordRepository.save(attendanceRecord);
    return attendanceRecord;
  }
}
