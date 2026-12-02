import { WorkSchedule } from './work-schedule.js';
import { WorkScheduleValidationError } from './work-schedule-errors.js';

const WORK_DAYS = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function requiredText(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new WorkScheduleValidationError(`${fieldName} is required`);
  }

  return value.trim();
}

function validTime(value, fieldName) {
  const time = requiredText(value, fieldName);

  if (!TIME_PATTERN.test(time)) {
    throw new WorkScheduleValidationError(`${fieldName} must be in HH:MM format`);
  }

  return time;
}

export function createWorkSchedule({ id, employeeId, workDays, startTime, endTime }) {
  if (!Array.isArray(workDays) || workDays.length === 0 || workDays.some((day) => !WORK_DAYS.has(day))) {
    throw new WorkScheduleValidationError('workDays must contain valid weekdays');
  }

  const normalizedStartTime = validTime(startTime, 'startTime');
  const normalizedEndTime = validTime(endTime, 'endTime');

  if (normalizedEndTime <= normalizedStartTime) {
    throw new WorkScheduleValidationError('endTime must be after startTime');
  }

  return new WorkSchedule({
    id,
    employeeId: requiredText(employeeId, 'employeeId'),
    workDays: [...new Set(workDays)],
    startTime: normalizedStartTime,
    endTime: normalizedEndTime
  });
}
