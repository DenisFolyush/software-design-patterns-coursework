import { EmployeeNotFoundError } from '../employees/domain/employee-errors.js';

export class CabinetValidationError extends Error {}

export function cabinetDate(value) {
  const date = value ?? new Date().toISOString().slice(0, 10);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new CabinetValidationError('asOf must be a calendar date in YYYY-MM-DD format');
  }
  return date;
}

// Facade combines existing read services without duplicating their storage.
export class CabinetService {
  constructor({ employeeRepository, departmentRepository, contractService, personnelOrdersService, leaveRequestRepository }) {
    Object.assign(this, { employeeRepository, departmentRepository, contractService, personnelOrdersService, leaveRequestRepository });
  }

  async employee(id) {
    const employee = await this.employeeRepository.findById(id);
    if (!employee) throw new EmployeeNotFoundError('employee not found');
    return employee;
  }

  async salary(id, asOf) {
    await this.employee(id);
    const date = cabinetDate(asOf);
    const contracts = (await this.contractService.list(id)).filter((contract) =>
      contract.status === 'active' && contract.startDate <= date && contract.endDate >= date);
    return {
      asOf: date,
      totalContractSalary: contracts.reduce((sum, contract) => sum + contract.salary, 0),
      contracts: contracts.map(({ id, salary, startDate, endDate }) => ({ id, salary, startDate, endDate }))
    };
  }

  async overview(id, asOf) {
    const employee = await this.employee(id);
    const [department, contracts, orders, leaveRequests, salary] = await Promise.all([
      this.departmentRepository.findById(employee.departmentId),
      this.contractService.list(id),
      this.personnelOrdersService.list(id),
      this.leaveRequestRepository.findAll({ employeeId: id }),
      this.salary(id, asOf)
    ]);
    return { employee, department, documents: { contracts, orders }, leaveRequests, salary };
  }
}
