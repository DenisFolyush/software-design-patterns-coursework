import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/persistence/database.js';
import { SqliteRepository } from '../src/persistence/sqlite-repository.js';
import { ExecuteOrderService } from '../src/personnel/execute-order-service.js';

async function fixture(database) {
  const repo = (table) => new SqliteRepository(database, table);
  await repo('departments').save({ id: 'd', name: 'HR' });
  await repo('employees').save({ id: 'e', email: 'e@example.com', departmentId: 'd', position: 'Engineer' });
  await repo('contracts').save({ id: 'c', employeeId: 'e', status: 'active', startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000 });
  await repo('personnel_orders').save({ id: 'o', employeeId: 'e', contractId: 'c', type: 'hire', status: 'issued', effectiveDate: '2026-01-01' });
  return repo;
}

test('execution writes employee and order atomically and prevents repeated execution', async () => {
  const database = openDatabase();
  try {
    const repo = await fixture(database);
    const service = new ExecuteOrderService(database, () => '2026-12-05T12:00:00Z');
    const order = service.execute('o', 'admin-id');
    assert.equal(order.status, 'executed');
    assert.equal(order.execution.actorId, 'admin-id');
    assert.equal((await repo('employees').findById('e')).employmentStatus, 'employed');
    assert.throws(() => service.execute('o'), { status: 409 });
    await repo('personnel_orders').save({ id: 'dismiss', employeeId: 'e', contractId: 'c', type: 'dismissal', status: 'issued', effectiveDate: '2026-06-01' });
    service.execute('dismiss');
    assert.equal((await repo('employees').findById('e')).employmentStatus, 'dismissed');
    assert.equal((await repo('contracts').findById('c')).endDate, '2026-06-01');
  } finally { database.close(); }
});

test('database failure rolls back employee change and leaves order unexecuted', async () => {
  const database = openDatabase();
  try {
    const repo = await fixture(database);
    database.exec("CREATE TRIGGER reject_order_update BEFORE UPDATE ON personnel_orders BEGIN SELECT RAISE(ABORT, 'injected failure'); END");
    assert.throws(() => new ExecuteOrderService(database).execute('o'), /injected failure/);
    assert.equal((await repo('employees').findById('e')).employmentStatus, undefined);
    assert.equal((await repo('personnel_orders').findById('o')).status, 'issued');
  } finally { database.close(); }
});
