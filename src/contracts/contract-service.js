import { randomUUID } from 'node:crypto';
import { DocumentRepository } from '../persistence/document-repository.js';

export class ContractError extends Error {}

function required(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new ContractError(`${name} is required`);
  return value.trim();
}

function calendarDate(value, name) {
  const date = required(value, name);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) throw new ContractError(`${name} must be a calendar date`);
  return date;
}

export class ContractService {
  constructor(employeeRepository, repository = new DocumentRepository()) {
    this.employeeRepository = employeeRepository;
    this.repository = repository;
  }

  async create(input) {
    const employeeId = required(input?.employeeId, 'employeeId');
    const employee = await this.employeeRepository.findById(employeeId);
    if (!employee) throw new ContractError('employee not found');
    const startDate = calendarDate(input?.startDate, 'startDate');
    const endDate = calendarDate(input?.endDate, 'endDate');
    const salary = input?.salary;
    if (endDate < startDate) throw new ContractError('contract dates are invalid');
    if (!Number.isFinite(salary) || salary <= 0) throw new ContractError('salary must be positive');
    const contract = Object.freeze({ id: randomUUID(), employeeId, startDate, endDate, salary, status: 'active' });
    await this.repository.save(contract);
    return contract;
  }

  async list(employeeId) {
    return this.repository.findAll({ employeeId });
  }

  async get(id) {
    const contract = await this.repository.findById(id);
    if (!contract) throw new ContractError('contract not found');
    return contract;
  }

  async terminate(id, terminationDate) {
    const contract = await this.get(id);
    if (contract.status === 'terminated') throw new ContractError('contract is already terminated');
    const endDate = calendarDate(terminationDate, 'terminationDate');
    if (endDate < contract.startDate || endDate > contract.endDate) throw new ContractError('termination date must be within contract period');
    const terminated = Object.freeze({ ...contract, endDate, status: 'terminated' });
    await this.repository.save(terminated);
    return terminated;
  }
}
