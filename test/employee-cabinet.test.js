import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppHandler, createAppServer } from '../src/app/create-server.js';

async function call(handler, method, url, body) {
  const request = { method, url, async *[Symbol.asyncIterator]() { yield JSON.stringify(body); } };
  const response = {
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = JSON.parse(body); }
  };
  await handler(request, response);
  return response;
}

async function seed(handler, suffix) {
  const department = (await call(handler, 'POST', '/api/v1/departments', { name: `Department ${suffix}` })).body;
  return (await call(handler, 'POST', '/api/v1/employees', {
    fullName: `Employee ${suffix}`, email: `${suffix}@example.com`, phone: '+380501234567',
    position: 'Engineer', departmentId: department.id
  })).body;
}

test('cabinet returns only the selected employee documents, salary and requests', async () => {
  const handler = createAppHandler();
  const first = await seed(handler, 'first');
  const second = await seed(handler, 'second');
  for (const employee of [first, second]) {
    await call(handler, 'POST', '/api/v1/contracts', {
      employeeId: employee.id, startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000
    });
    await call(handler, 'POST', '/api/v1/personnel-orders', {
      employeeId: employee.id, type: 'hire', effectiveDate: '2026-01-01'
    });
    await call(handler, 'POST', '/api/v1/leave-requests', {
      employeeId: employee.id, leaveType: 'vacation', startDate: '2026-06-01', endDate: '2026-06-02'
    });
  }
  const response = await call(handler, 'GET', `/api/v1/employees/${first.id}/cabinet?asOf=2026-06-01`);
  assert.equal(response.status, 200);
  assert.equal(response.body.employee.id, first.id);
  assert.equal(response.body.department.id, first.departmentId);
  for (const records of [response.body.documents.contracts, response.body.documents.orders, response.body.leaveRequests]) {
    assert.equal(records.length, 1);
    assert.equal(records[0].employeeId, first.id);
  }
  assert.equal(response.body.salary.totalContractSalary, 1000);
});

test('salary respects inclusive dates, termination and future contracts', async () => {
  const handler = createAppHandler();
  const employee = await seed(handler, 'salary');
  const path = `/api/v1/employees/${employee.id}/salary`;
  assert.equal((await call(handler, 'GET', path)).body.totalContractSalary, 0);
  const contract = (await call(handler, 'POST', '/api/v1/contracts', {
    employeeId: employee.id, startDate: '2026-01-01', endDate: '2026-12-31', salary: 1500
  })).body;
  for (const date of ['2026-01-01', '2026-12-31']) {
    assert.equal((await call(handler, 'GET', `${path}?asOf=${date}`)).body.totalContractSalary, 1500);
  }
  assert.equal((await call(handler, 'GET', `${path}?asOf=2025-12-31`)).body.totalContractSalary, 0);
  assert.equal((await call(handler, 'GET', `${path}?asOf=2027-01-01`)).body.totalContractSalary, 0);
  await call(handler, 'POST', `/api/v1/contracts/${contract.id}/terminate`, { terminationDate: '2026-06-01' });
  assert.equal((await call(handler, 'GET', `${path}?asOf=2026-02-01`)).body.totalContractSalary, 0);
});

test('cabinet validates dates, repeated filters and missing employees', async () => {
  const handler = createAppHandler();
  const employee = await seed(handler, 'validation');
  for (const query of ['asOf=2026-02-30', 'asOf=', 'other=x', 'asOf=2026-01-01&asOf=2026-02-01']) {
    assert.equal((await call(handler, 'GET', `/api/v1/employees/${employee.id}/cabinet?${query}`)).status, 400);
  }
  assert.equal((await call(handler, 'GET', '/api/v1/employees/missing/cabinet')).status, 404);
  assert.equal((await call(handler, 'GET', '/api/v1/employees/missing/salary')).status, 404);
});

test('real server wiring serves health through its request listener without a TCP port', async () => {
  const server = createAppServer();
  const response = { writeHead(status) { this.status = status; }, end(body) { this.body = body; } };
  server.emit('request', { method: 'GET', url: '/api/v1/health' }, response);
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.body), { status: 'ok' });
});
