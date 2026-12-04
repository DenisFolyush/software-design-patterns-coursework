import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, TABLES } from '../src/persistence/database.js';
import { SqliteRepository } from '../src/persistence/sqlite-repository.js';
import { createDependencies, createAppHandler } from '../src/app/create-server.js';

test('all HR records and workflow updates survive reopening the database', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'hrms-db-'));
  const path = join(directory, 'test.sqlite');
  let database = openDatabase(path);
  try {
    const services = createDependencies(database);
    const department = await services.createDepartmentService.execute({ name: 'Engineering' });
    const employee = await services.createEmployeeService.execute({ fullName: 'Olena', email: 'olena@example.com', phone: '123', position: 'Engineer', departmentId: department.id });
    const contract = await services.contractService.create({ employeeId: employee.id, startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000 });
    await services.personnelOrdersService.create({ employeeId: employee.id, type: 'hire', effectiveDate: '2026-01-01' });
    const leave = await services.submitLeaveRequestService.execute({ employeeId: employee.id, leaveType: 'vacation', startDate: '2026-06-01', endDate: '2026-06-02' });
    await services.decideLeaveRequestService.execute(leave.id, 'approve');
    const attendance = await services.checkInService.execute({ employeeId: employee.id, workDate: '2026-06-03', checkInTime: '09:00' });
    await services.checkOutService.execute(attendance.id, '18:00');
    await services.createWorkScheduleService.execute({ employeeId: employee.id, workDays: ['monday'], startTime: '09:00', endTime: '18:00' });
    const vacancy = await services.createVacancyService.execute({ departmentId: department.id, title: 'Engineer', description: 'Build software' });
    await services.submitApplicationService.execute({ vacancyId: vacancy.id, fullName: 'Ihor', email: 'ihor@example.com' });
    database.close();
    database = openDatabase(path);
    const restored = createDependencies(database);
    const cabinet = await restored.cabinetService.overview(employee.id, '2026-06-03');
    assert.equal(cabinet.salary.totalContractSalary, 1000);
    assert.equal(cabinet.documents.orders.length, 1);
    assert.equal(cabinet.leaveRequests[0].status, 'approved');
    assert.equal((await new SqliteRepository(database, 'attendance').findById(attendance.id)).checkOutTime, '18:00');
    for (const table of TABLES) assert.equal((await new SqliteRepository(database, table).findAll()).length, 1, table);
    await restored.contractService.terminate(contract.id, '2026-06-30');
    assert.equal((await restored.contractService.get(contract.id)).status, 'terminated');
    assert.equal(database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count, 1);
  } finally {
    database.close();
    rmSync(directory, { recursive: true });
  }
});

test('SQLite enforces foreign keys, uniqueness, deletion restrictions and safe bindings', async () => {
  const database = openDatabase();
  try {
    const departments = new SqliteRepository(database, 'departments');
    const employees = new SqliteRepository(database, 'employees');
    await departments.save({ id: 'd', name: 'Engineering' });
    await assert.rejects(() => departments.save({ id: 'other', name: 'ENGINEERING' }));
    await assert.rejects(() => employees.save({ id: 'e', email: 'e@example.com', departmentId: 'missing' }));
    await employees.save({ id: 'e', email: 'e@example.com', departmentId: 'd' });
    const contracts = new SqliteRepository(database, 'contracts');
    await contracts.save({ id: 'c', employeeId: 'e' });
    await assert.rejects(() => employees.deleteById('e'));
    assert.equal(await employees.findById("' OR 1=1 --"), null);
    assert.throws(() => new SqliteRepository(database, 'employees; DROP TABLE employees'));
    const attendance = new SqliteRepository(database, 'attendance');
    await attendance.save({ id: 'a', employeeId: 'e', workDate: '2026-01-01' });
    await assert.rejects(() => attendance.save({ id: 'b', employeeId: 'e', workDate: '2026-01-01' }));
    assert.equal(await employees.deleteById('missing'), false);
  } finally { database.close(); }
});

test('HTTP handler can create and read persisted departments', async () => {
  const database = openDatabase();
  try {
    const handler = createAppHandler(createDependencies(database));
    const response = { writeHead(status) { this.status = status; }, end(body) { this.body = JSON.parse(body); } };
    await handler({ method: 'POST', url: '/api/v1/departments', async *[Symbol.asyncIterator]() { yield '{"name":"HR"}'; } }, response);
    assert.equal(response.status, 201);
    await handler({ method: 'GET', url: '/api/v1/departments' }, response);
    assert.equal(response.body[0].name, 'HR');
  } finally { database.close(); }
});
