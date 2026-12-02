import { AttendanceRecord } from './attendance-record.js';
import { AttendanceValidationError } from './attendance-errors.js';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function requiredText(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AttendanceValidationError(`${fieldName} is required`);
  }

  return value.trim();
}

function validDate(value) {
  const date = requiredText(value, 'workDate');
  const parsedDate = new Date(`${date}T00:00:00Z`);

  if (!ISO_DATE_PATTERN.test(date) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new AttendanceValidationError('workDate must be an ISO date');
  }

  return date;
}

export function validAttendanceTime(value, fieldName) {
  const time = requiredText(value, fieldName);

  if (!TIME_PATTERN.test(time)) {
    throw new AttendanceValidationError(`${fieldName} must be in HH:MM format`);
  }

  return time;
}

export function createAttendanceRecord({ id, employeeId, workDate, checkInTime }) {
  return new AttendanceRecord({
    id,
    employeeId: requiredText(employeeId, 'employeeId'),
    workDate: validDate(workDate),
    checkInTime: validAttendanceTime(checkInTime, 'checkInTime')
  });
}
