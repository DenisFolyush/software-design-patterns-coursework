import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createAppServer, createDependencies } from '../src/app/create-server.js';
import { openDatabase } from '../src/persistence/database.js';

function send(server, method, url, body = '', token) {
  return new Promise((resolve, reject) => {
    const request = Readable.from([Buffer.from(body)]);
    Object.assign(request, { method, url, headers: token ? { authorization: `Bearer ${token}` } : {} });
    const response = {
      headersSent: false,
      setHeader() {},
      writeHead(status) { this.status = status; this.headersSent = true; },
      end(value) { resolve({ status: this.status, body: value ? JSON.parse(value) : null }); },
      destroy() { reject(new Error('response destroyed')); }
    };
    server.emit('request', request, response);
  });
}

test('production composition enforces auth then returns bounded body and SQLite conflict responses', async () => {
  const database = openDatabase();
  try {
    const services = createDependencies(database, { authentication: true });
    await services.authentication.users.create({ email: 'admin@example.com', password: 'strong-password-123', role: 'admin' }, true);
    const server = createAppServer(services);
    assert.equal((await send(server, 'POST', '/api/v1/contracts', 'null')).status, 401);
    const login = await send(server, 'POST', '/api/v1/auth/login', JSON.stringify({ email: 'admin@example.com', password: 'strong-password-123' }));
    const token = login.body.token;
    assert.equal((await send(server, 'POST', '/api/v1/contracts', 'null', token)).status, 400);
    assert.equal((await send(server, 'POST', '/api/v1/contracts', JSON.stringify({ text: 'x'.repeat(66000) }), token)).status, 413);
    const department = await services.createDepartmentService.execute({ name: 'HR' });
    const employee = await services.createEmployeeService.execute({ fullName: 'Olena', position: 'Engineer', email: 'olena@example.com', phone: '123', departmentId: department.id });
    await services.contractService.create({ employeeId: employee.id, startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000 });
    const conflict = await send(server, 'DELETE', `/api/v1/employees/${employee.id}`, '', token);
    assert.equal(conflict.status, 409);
    assert.deepEqual(conflict.body, { error: 'record conflicts with stored data' });
    assert.equal((await services.getEmployeeService.execute(employee.id)).id, employee.id);
  } finally { database.close(); }
});

test('unexpected async errors do not leak internals or break subsequent requests', async () => {
  const services = createDependencies();
  services.contractService.create = async () => { throw new Error('secret connection string and SQL'); };
  const server = createAppServer(services);
  const response = await send(server, 'POST', '/api/v1/contracts', '{}');
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { error: 'internal server error' });
  assert.equal((await send(server, 'GET', '/api/v1/health')).status, 200);
});
