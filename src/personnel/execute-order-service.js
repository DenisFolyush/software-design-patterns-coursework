import { planOrderExecution, OrderExecutionError } from './order-execution-policy.js';

export class ExecuteOrderService {
  constructor(database, clock = () => new Date().toISOString()) { this.database = database; this.clock = clock; }

  execute(id, actorId = null) {
    const database = this.database;
    if (!database) throw new OrderExecutionError('order execution requires persistent SQLite storage', 503);
    database.exec('BEGIN IMMEDIATE');
    try {
      const read = (table, key) => {
        const row = database.prepare(`SELECT data FROM ${table} WHERE id = ?`).get(key);
        return row ? JSON.parse(row.data) : null;
      };
      const write = (table, record) => database.prepare(`UPDATE ${table} SET data = ? WHERE id = ?`).run(JSON.stringify(record), record.id);
      const order = read('personnel_orders', id);
      if (!order) throw new OrderExecutionError('order not found', 404);
      const employee = read('employees', order.employeeId);
      if (!employee) throw new OrderExecutionError('employee not found', 404);
      const contracts = database.prepare('SELECT data FROM contracts WHERE employee_id = ? ORDER BY id').all(employee.id).map((row) => JSON.parse(row.data));
      const department = order.departmentId ? read('departments', order.departmentId) : null;
      const executedAt = this.clock();
      const changes = planOrderExecution({ order, employee, contracts, department, today: executedAt.slice(0, 10) });
      const snapshot = (record) => ({ departmentId: record.departmentId, position: record.position, employmentStatus: record.employmentStatus ?? 'registered' });
      const executed = { ...order, status: 'executed', execution: {
        actorId, executedAt, employeeBefore: snapshot(employee), employeeAfter: snapshot(changes.employee),
        contracts: changes.contracts.map((contract) => ({ id: contract.id, before: contracts.find((c) => c.id === contract.id), after: contract }))
      } };
      write('employees', changes.employee);
      for (const contract of changes.contracts) write('contracts', contract);
      write('personnel_orders', executed);
      database.exec('COMMIT');
      return executed;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }
}
