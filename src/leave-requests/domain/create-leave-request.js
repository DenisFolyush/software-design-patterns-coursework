import { LeaveRequest } from './leave-request.js';
import { LeaveRequestValidationError } from './leave-request-errors.js';

const LEAVE_TYPES = new Set(['vacation', 'sick-leave', 'business-trip']);
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function requiredText(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new LeaveRequestValidationError(`${fieldName} is required`);
  }

  return value.trim();
}

function validDate(value, fieldName) {
  const date = requiredText(value, fieldName);
  const parsedDate = new Date(`${date}T00:00:00Z`);

  if (!ISO_DATE_PATTERN.test(date) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new LeaveRequestValidationError(`${fieldName} must be an ISO date`);
  }

  return date;
}

export function createLeaveRequest({ id, employeeId, leaveType, startDate, endDate }) {
  const normalizedLeaveType = requiredText(leaveType, 'leaveType');

  if (!LEAVE_TYPES.has(normalizedLeaveType)) {
    throw new LeaveRequestValidationError('leaveType must be vacation, sick-leave, or business-trip');
  }

  const normalizedStartDate = validDate(startDate, 'startDate');
  const normalizedEndDate = validDate(endDate, 'endDate');

  if (normalizedEndDate < normalizedStartDate) {
    throw new LeaveRequestValidationError('endDate must not be before startDate');
  }

  return new LeaveRequest({
    id,
    employeeId: requiredText(employeeId, 'employeeId'),
    leaveType: normalizedLeaveType,
    startDate: normalizedStartDate,
    endDate: normalizedEndDate,
    status: 'pending'
  });
}
