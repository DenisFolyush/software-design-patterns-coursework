import { AttendanceRecord } from './attendance-record.js';
import { validAttendanceTime } from './create-attendance-record.js';
import { AttendanceRecordStateError, AttendanceValidationError } from './attendance-errors.js';

export function checkOutAttendanceRecord(attendanceRecord, checkOutTime) {
  if (attendanceRecord.checkOutTime) {
    throw new AttendanceRecordStateError('attendance record has already been checked out');
  }

  const normalizedCheckOutTime = validAttendanceTime(checkOutTime, 'checkOutTime');

  if (normalizedCheckOutTime <= attendanceRecord.checkInTime) {
    throw new AttendanceValidationError('checkOutTime must be after checkInTime');
  }

  return new AttendanceRecord({ ...attendanceRecord, checkOutTime: normalizedCheckOutTime });
}
