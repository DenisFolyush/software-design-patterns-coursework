import { randomUUID } from 'node:crypto';
import { EmployeeNotFoundError } from '../employees/domain/employee-errors.js';

export class PersonnelOrderError extends Error {}

const TYPES = new Set(['hire', 'transfer', 'dismissal']);

function text(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new PersonnelOrderError(`${name} is required`);
  return value.trim();
}

export class PersonnelOrdersService {
  constructor(employeeRepository) { this.employeeRepository = employeeRepository; this.orders = new Map(); }
  async create(input) {
    const employeeId = text(input?.employeeId, 'employeeId');
    if (!await this.employeeRepository.findById(employeeId)) throw new EmployeeNotFoundError('employee not found');
    const type = text(input?.type, 'type');
    if (!TYPES.has(type)) throw new PersonnelOrderError('type must be hire, transfer, or dismissal');
    const effectiveDate = text(input?.effectiveDate, 'effectiveDate');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) throw new PersonnelOrderError('effectiveDate must be an ISO date');
    const order = Object.freeze({ id: randomUUID(), employeeId, type, effectiveDate, details: typeof input?.details === 'string' ? input.details.trim() : '', status: 'issued' });
    this.orders.set(order.id, order); return order;
  }
  async list(employeeId) { return [...this.orders.values()].filter((order) => !employeeId || order.employeeId === employeeId); }
}
