import { randomUUID } from 'node:crypto';
import { DocumentRepository } from '../persistence/document-repository.js';
import { EmployeeNotFoundError } from '../employees/domain/employee-errors.js';

export class PersonnelOrderError extends Error {}

const TYPES = new Set(['hire', 'transfer', 'dismissal']);

function text(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new PersonnelOrderError(`${name} is required`);
  return value.trim();
}

export class PersonnelOrdersService {
  constructor(employeeRepository, repository = new DocumentRepository()) { this.employeeRepository = employeeRepository; this.repository = repository; }
  async create(input) {
    const employeeId = text(input?.employeeId, 'employeeId');
    if (!await this.employeeRepository.findById(employeeId)) throw new EmployeeNotFoundError('employee not found');
    const type = text(input?.type, 'type');
    if (!TYPES.has(type)) throw new PersonnelOrderError('type must be hire, transfer, or dismissal');
    const effectiveDate = text(input?.effectiveDate, 'effectiveDate');
    const parsedDate = new Date(`${effectiveDate}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== effectiveDate) throw new PersonnelOrderError('effectiveDate must be a calendar date');
    if (input.details !== undefined && typeof input.details !== 'string') throw new PersonnelOrderError('details must be text');
    const order = Object.freeze({ id: randomUUID(), employeeId, type, effectiveDate, details: typeof input?.details === 'string' ? input.details.trim() : '', status: 'issued' });
    const linkage = {};
    for (const key of ['contractId', 'departmentId', 'position']) {
      if (input[key] !== undefined) linkage[key] = text(input[key], key);
    }
    const linkedOrder = Object.freeze({ ...order, ...linkage });
    await this.repository.save(linkedOrder); return linkedOrder;
  }
  async list(employeeId) { return this.repository.findAll({ employeeId }); }
}
