import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/persistence/database.js';
import { createAppHandler, createDependencies } from '../src/app/create-server.js';
import { AuthStore } from '../src/auth/auth-store.js';
import { UserService } from '../src/auth/user-service.js';
import { SqliteRepository } from '../src/persistence/sqlite-repository.js';

async function call(handler, method, url, body, token) {
  const response = { writeHead(status) { this.status = status; }, end(text) { this.body = text ? JSON.parse(text) : null; } };
  await handler({ method, url, headers: { authorization: token ? `Bearer ${token}` : undefined }, async *[Symbol.asyncIterator]() { yield JSON.stringify(body); } }, response);
  return response;
}

test('HTTP authorization blocks anonymous access and isolates employee records', async () => {
  const database = openDatabase();
  try {
    await new SqliteRepository(database, 'departments').save({ id: 'd', name: 'HR' });
    for (const id of ['e1', 'e2']) await new SqliteRepository(database, 'employees').save({ id, email: `${id}@example.com`, departmentId: 'd' });
    const users = new UserService(new AuthStore(database));
    for (const role of ['admin', 'hr', 'employee']) await users.create({ email: `${role}@example.com`, password: 'strong-password-123', role, ...(role === 'employee' ? { employeeId: 'e1' } : {}) });
    const handler = createAppHandler(createDependencies(database, { authentication: true }));
    assert.equal((await call(handler, 'GET', '/api/v1/employees')).status, 401);
    assert.equal((await call(handler, 'GET', '/api/v1/health')).status, 200);
    const tokens = {};
    for (const role of ['admin', 'hr', 'employee']) {
      const login = await call(handler, 'POST', '/api/v1/auth/login', { email: `${role}@example.com`, password: 'strong-password-123' });
      assert.equal(login.status, 200);
      tokens[role] = login.body.token;
    }
    assert.equal((await call(handler, 'GET', '/api/v1/employees/e1/cabinet', undefined, tokens.employee)).status, 200);
    for (const path of ['/api/v1/employees/e2/cabinet', '/api/v1/employees', '/api/v1/reports/salary-expenses', '/api/v1/contracts', '/api/v1/users']) {
      assert.equal((await call(handler, 'GET', path, undefined, tokens.employee)).status, 403, path);
    }
    assert.equal((await call(handler, 'GET', '/api/v1/employees', undefined, tokens.hr)).status, 200);
    assert.equal((await call(handler, 'POST', '/api/v1/users', {}, tokens.hr)).status, 403);
    assert.equal((await call(handler, 'POST', '/api/v1/users', { email: 'another@example.com', password: 'strong-password-123', role: 'hr' }, tokens.admin)).status, 201);
    const leave = { employeeId: 'e1', leaveType: 'vacation', startDate: '2026-12-01', endDate: '2026-12-02' };
    assert.equal((await call(handler, 'POST', '/api/v1/leave-requests', leave, tokens.employee)).status, 201);
    assert.equal((await call(handler, 'POST', '/api/v1/leave-requests', { ...leave, employeeId: 'e2' }, tokens.employee)).status, 403);
    assert.equal((await call(handler, 'GET', '/api/v1/leave-requests', undefined, tokens.employee)).body.length, 1);
    assert.equal((await call(handler, 'GET', '/api/v1/leave-requests?employeeId=e2', undefined, tokens.employee)).status, 403);
    await call(handler, 'POST', '/api/v1/work-schedules', { employeeId: 'e1', workDays: ['monday'], startTime: '09:00', endTime: '18:00' }, tokens.hr);
    await call(handler, 'POST', '/api/v1/work-schedules', { employeeId: 'e2', workDays: ['tuesday'], startTime: '09:00', endTime: '18:00' }, tokens.hr);
    const attendance = await call(handler, 'POST', '/api/v1/attendance-records/check-in', { employeeId: 'e1', workDate: '2026-12-01', checkInTime: '09:00' }, tokens.hr);
    await call(handler, 'POST', '/api/v1/attendance-records/check-in', { employeeId: 'e2', workDate: '2026-12-01', checkInTime: '09:00' }, tokens.hr);
    for (const resource of ['work-schedules', 'attendance-records']) {
      const mine = await call(handler, 'GET', `/api/v1/${resource}`, undefined, tokens.employee);
      assert.equal(mine.body.length, 1);
      assert.equal(mine.body[0].employeeId, 'e1');
      assert.equal((await call(handler, 'GET', `/api/v1/${resource}?employeeId=e2`, undefined, tokens.employee)).status, 403);
      assert.equal((await call(handler, 'GET', `/api/v1/${resource}`, undefined, tokens.hr)).body.length, 2);
      assert.equal((await call(handler, 'GET', `/api/v1/${resource}?unknown=x`, undefined, tokens.hr)).status, 400);
    }
    assert.equal((await call(handler, 'POST', `/api/v1/attendance-records/${attendance.body.id}/check-out`, { checkOutTime: '18:00' }, tokens.employee)).status, 403);
    const contract = await call(handler, 'POST', '/api/v1/contracts', { employeeId: 'e1', startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000 }, tokens.hr);
    const single = await call(handler, 'GET', `/api/v1/contracts/${contract.body.id}`, undefined, tokens.hr);
    assert.equal(single.body.id, contract.body.id);
    const hire = await call(handler, 'POST', '/api/v1/personnel-orders', { employeeId: 'e1', type: 'hire', effectiveDate: '2026-01-01', contractId: contract.body.id }, tokens.hr);
    assert.equal((await call(handler, 'POST', `/api/v1/personnel-orders/${hire.body.id}/execute`, {}, tokens.employee)).status, 403);
    const execution = await call(handler, 'POST', `/api/v1/personnel-orders/${hire.body.id}/execute`, { actorId: 'spoofed' }, tokens.hr);
    assert.equal(execution.status, 200);
    assert.notEqual(execution.body.execution.actorId, 'spoofed');
    assert.equal(typeof execution.body.execution.actorId, 'string');
    assert.equal((await call(handler, 'POST', `/api/v1/personnel-orders/${hire.body.id}/execute`, {}, tokens.hr)).status, 409);
    assert.equal((await call(handler, 'POST', '/api/v1/leave-requests/anything/approve', {}, tokens.employee)).status, 403);
    assert.equal((await call(handler, 'POST', '/api/v1/auth/logout', {}, tokens.employee)).status, 204);
    assert.equal((await call(handler, 'GET', '/api/v1/auth/me', undefined, tokens.employee)).status, 401);
  } finally { database.close(); }
});
