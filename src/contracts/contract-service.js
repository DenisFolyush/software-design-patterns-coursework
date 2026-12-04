import { randomUUID } from 'node:crypto';
import { DocumentRepository } from '../persistence/document-repository.js';

export class ContractError extends Error {}

function required(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new ContractError(`${name} is required`);
  return value.trim();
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
    const startDate = required(input?.startDate, 'startDate');
    const endDate = required(input?.endDate, 'endDate');
    const salary = Number(input?.salary);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < startDate) throw new ContractError('contract dates are invalid');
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
    const endDate = required(terminationDate, 'terminationDate');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < contract.startDate) throw new ContractError('termination date is invalid');
    if (contract.status === 'terminated') throw new ContractError('contract is already terminated');
    const terminated = Object.freeze({ ...contract, endDate, status: 'terminated' });
    await this.repository.save(terminated);
    return terminated;
  }
}
