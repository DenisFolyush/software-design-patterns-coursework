import test from 'node:test';
import assert from 'node:assert/strict';
import { readJsonBody } from '../src/shared/read-json-body.js';
import { createAppHandler } from '../src/app/create-server.js';

function request(text, url = '/api/v1/departments') {
  return { method: 'POST', url, async *[Symbol.asyncIterator]() { yield text; } };
}

test('shared JSON parser bounds byte size and rejects nonobject bodies', async () => {
  for (const value of ['', '{', 'null', '[]', 'true', '42', '"text"']) {
    await assert.rejects(() => readJsonBody(request(value)), { status: 400 });
  }
  await assert.rejects(() => readJsonBody(request(JSON.stringify({ text: 'я'.repeat(33000) }))), { status: 413 });
  const body = { name: 'Відділ' };
  const encoded = Buffer.from(JSON.stringify(body));
  assert.deepEqual(await readJsonBody({ async *[Symbol.asyncIterator]() { for (const byte of encoded) yield Buffer.from([byte]); } }), body);
});

test('invalid bodies produce HTTP errors across business command endpoints', async () => {
  const handler = createAppHandler();
  for (const path of ['departments', 'employees', 'contracts', 'personnel-orders', 'applications', 'vacancies', 'work-schedules', 'leave-requests', 'attendance-records/check-in']) {
    for (const body of ['null', '{', '[]', JSON.stringify({ text: 'x'.repeat(66000) })]) {
      const response = { writeHead(status) { this.status = status; }, end(text) { this.body = JSON.parse(text); } };
      await handler(request(body, `/api/v1/${path}`), response);
      assert.equal(response.status, body.length > 65536 ? 413 : 400, path);
      assert.equal(typeof response.body.error, 'string');
    }
  }
});

test('clients cannot choose IDs or overwrite records through creation endpoints', async () => {
  const handler = createAppHandler();
  async function create(path, input) {
    const response = { writeHead(status) { this.status = status; }, end(text) { this.body = JSON.parse(text); } };
    await handler(request(JSON.stringify({ ...input, id: 'chosen-by-client' }), `/api/v1/${path}`), response);
    assert.equal(response.status, 201, path);
    assert.notEqual(response.body.id, 'chosen-by-client', path);
    assert.match(response.body.id, /^[a-f0-9-]{36}$/);
    return response.body;
  }
  const department = await create('departments', { name: 'HR' });
  const employee = await create('employees', { fullName: 'Olena', position: 'Engineer', email: 'olena@example.com', phone: '123', departmentId: department.id });
  const vacancy = await create('vacancies', { title: 'Engineer', description: 'Work', departmentId: department.id });
  await create('applications', { vacancyId: vacancy.id, fullName: 'Ihor', email: 'ihor@example.com' });
  await create('leave-requests', { employeeId: employee.id, leaveType: 'vacation', startDate: '2026-12-01', endDate: '2026-12-02' });
  await create('work-schedules', { employeeId: employee.id, workDays: ['monday'], startTime: '09:00', endTime: '18:00' });
  await create('attendance-records/check-in', { employeeId: employee.id, workDate: '2026-12-01', checkInTime: '09:00' });
  const second = await create('departments', { name: 'Engineering' });
  assert.notEqual(second.id, department.id);
});

test('document lists match exact paths and reject ambiguous filters', async () => {
  const handler = createAppHandler();
  for (const [url, expected] of [
    ['/api/v1/personnel-orders-extra', 404], ['/api/v1/personnel-orders/unknown', 404],
    ['/api/v1/contracts-extra', 404], ['/api/v1/contracts/missing', 404],
    ['/api/v1/personnel-orders?employeeId=', 400], ['/api/v1/contracts?employeeId=a&employeeId=b', 400],
    ['/api/v1/contracts?unknown=x', 400], ['/api/v1/personnel-orders?employeeId=missing', 200]
  ]) {
    const response = { writeHead(status) { this.status = status; }, end() {} };
    await handler({ method: 'GET', url }, response);
    assert.equal(response.status, expected, url);
  }
});
