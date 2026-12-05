export class OrderExecutionError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function planOrderExecution({ order, employee, department, contracts, today }) {
  const parsed = new Date(`${order.effectiveDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(order.effectiveDate) || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== order.effectiveDate) {
    throw new OrderExecutionError('effectiveDate must be a calendar date');
  }
  if (order.status !== 'issued') throw new OrderExecutionError('order has already been executed', 409);
  if (order.effectiveDate > today) throw new OrderExecutionError('future orders cannot be executed yet');
  if (employee.employmentEffectiveDate && order.effectiveDate < employee.employmentEffectiveDate) {
    throw new OrderExecutionError('order predates the last employment change', 409);
  }
  const status = employee.employmentStatus ?? 'registered';
  const selected = contracts.find((contract) => contract.id === order.contractId);
  if (!selected || selected.employeeId !== employee.id || selected.status !== 'active' ||
    selected.startDate > order.effectiveDate || selected.endDate < order.effectiveDate) {
    throw new OrderExecutionError('order requires an owned active contract covering effectiveDate');
  }
  let updatedEmployee;
  const updatedContracts = [];
  if (order.type === 'hire') {
    if (!['registered', 'dismissed'].includes(status)) throw new OrderExecutionError('employee is already employed', 409);
    updatedEmployee = { ...employee, employmentStatus: 'employed' };
  } else if (order.type === 'transfer') {
    if (status !== 'employed') throw new OrderExecutionError('only employed staff can be transferred', 409);
    if (!department || department.id !== order.departmentId) throw new OrderExecutionError('target department not found', 404);
    if (typeof order.position !== 'string' || !order.position.trim()) throw new OrderExecutionError('target position is required');
    updatedEmployee = { ...employee, departmentId: department.id, position: order.position.trim() };
  } else if (order.type === 'dismissal') {
    if (status !== 'employed') throw new OrderExecutionError('only employed staff can be dismissed', 409);
    updatedEmployee = { ...employee, employmentStatus: 'dismissed' };
    for (const contract of contracts) {
      if (contract.employeeId !== employee.id || contract.status !== 'active') continue;
      updatedContracts.push(contract.startDate > order.effectiveDate
        ? { ...contract, status: 'cancelled' }
        : { ...contract, status: 'terminated', endDate: contract.endDate < order.effectiveDate ? contract.endDate : order.effectiveDate });
    }
  } else throw new OrderExecutionError('unsupported order type');
  updatedEmployee.employmentEffectiveDate = order.effectiveDate;
  return { employee: updatedEmployee, contracts: updatedContracts };
}
