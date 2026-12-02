import { checkOutAttendanceRecord } from '../domain/check-out-attendance-record.js';
import { AttendanceRecordNotFoundError } from '../domain/attendance-errors.js';

export class CheckOutService {
  constructor(attendanceRecordRepository) {
    this.attendanceRecordRepository = attendanceRecordRepository;
  }

  async execute(id, checkOutTime) {
    const attendanceRecord = await this.attendanceRecordRepository.findById(id);

    if (!attendanceRecord) {
      throw new AttendanceRecordNotFoundError('attendance record not found');
    }

    const completedAttendanceRecord = checkOutAttendanceRecord(attendanceRecord, checkOutTime);
    await this.attendanceRecordRepository.save(completedAttendanceRecord);
    return completedAttendanceRecord;
  }
}
