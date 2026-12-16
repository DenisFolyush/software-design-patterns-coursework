import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/persistence/database.js';
import { SqliteRepository } from '../src/persistence/sqlite-repository.js';
import { ExecuteOrderService } from '../src/personnel/execute-order-service.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDependencies } from '../src/app/create-server.js';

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

test('transfer and employment state persist across profile edits and database reopen', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'hrms-orders-'));
  const path = join(directory, 'test.sqlite');
  let database = openDatabase(path);
  try {
    const repo = await fixture(database);
    const service = new ExecuteOrderService(database, () => '2026-12-05T12:00:00Z');
    service.execute('o');
    await repo('departments').save({ id: 'd2', name: 'Engineering' });
    await repo('personnel_orders').save({ id: 'transfer', employeeId: 'e', contractId: 'c', type: 'transfer', departmentId: 'd2', position: 'Lead', status: 'issued', effectiveDate: '2026-06-01' });
    service.execute('transfer');
    const services = createDependencies(database);
    const employee = await services.updateEmployeeService.execute('e', { fullName: 'Olena', email: 'e@example.com', phone: '123', position: 'Lead', departmentId: 'd2', employmentStatus: 'dismissed' });
    assert.equal(employee.employmentStatus, 'employed');
    assert.equal(employee.employmentEffectiveDate, '2026-06-01');
    database.close();
    database = openDatabase(path);
    const restored = await new SqliteRepository(database, 'employees').findById('e');
    assert.equal(restored.departmentId, 'd2');
    assert.equal(restored.position, 'Lead');
    assert.equal(restored.employmentStatus, 'employed');
    const order = await new SqliteRepository(database, 'personnel_orders').findById('transfer');
    assert.equal(order.execution.employeeBefore.departmentId, 'd');
    assert.equal(order.execution.employeeAfter.departmentId, 'd2');
    assert.throws(() => new ExecuteOrderService(database).execute('transfer'), { status: 409 });
  } finally { database.close(); rmSync(directory, { recursive: true }); }
});

test('invalid links cannot change employee contracts or order state', async () => {
  const database = openDatabase();
  try {
    const repo = await fixture(database);
    await repo('personnel_orders').save({ id: 'bad', employeeId: 'e', type: 'hire', contractId: 'foreign-contract', status: 'issued', effectiveDate: '2026-01-01' });
    assert.throws(() => new ExecuteOrderService(database).execute('bad'), { status: 400 });
    assert.equal((await repo('employees').findById('e')).employmentStatus, undefined);
    assert.equal((await repo('contracts').findById('c')).status, 'active');
    assert.equal((await repo('personnel_orders').findById('bad')).status, 'issued');
  } finally { database.close(); }
});
