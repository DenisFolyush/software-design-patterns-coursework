import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppHandler } from '../src/app/create-server.js';

function createJsonRequest(url, body) {
  return {
    method: 'POST',
    url,
    async *[Symbol.asyncIterator]() {
      yield JSON.stringify(body);
    }
  };
}

async function invokeHandler(handler, request) {
  const response = {
    headers: {},
    statusCode: undefined,
    body: undefined,
    end(body) {
      this.body = body;
    },
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    }
  };

  await handler(request, response);
  return response;
}

async function createEmployee(handler) {
  const departmentResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/departments', { name: 'Engineering' })
  );
  const department = JSON.parse(departmentResponse.body);
  const employeeResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/employees', {
      fullName: 'Olena Kovalenko',
      position: 'Software Engineer',
      email: 'olena.kovalenko@example.com',
      phone: '+380501234567',
      departmentId: department.id
    })
  );

  return JSON.parse(employeeResponse.body);
}

function checkInInput(employeeId, overrides = {}) {
  return {
    employeeId,
    workDate: '2026-12-02',
    checkInTime: '09:00',
    ...overrides
  };
}

test('POST /api/v1/attendance-records/check-in records employee attendance', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const input = checkInInput(employee.id);
  const response = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/attendance-records/check-in', input)
  );
  const attendanceRecord = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(attendanceRecord.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...attendanceRecord, id: undefined }, { ...input, checkOutTime: null, id: undefined });
});

test('POST /api/v1/attendance-records/check-in rejects a duplicate work date', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const input = checkInInput(employee.id);
  await invokeHandler(handler, createJsonRequest('/api/v1/attendance-records/check-in', input));
  const response = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/attendance-records/check-in', input)
  );

  assert.equal(response.statusCode, 409);
  assert.deepEqual(JSON.parse(response.body), {
    error: 'attendance record already exists for this work date'
  });
});

test('POST /api/v1/attendance-records/check-in validates time and employee', async () => {
  const invalidTimeResponse = await invokeHandler(
    createAppHandler(),
    createJsonRequest('/api/v1/attendance-records/check-in', checkInInput('missing-employee', { checkInTime: '9:00' }))
  );
  const missingEmployeeResponse = await invokeHandler(
    createAppHandler(),
    createJsonRequest('/api/v1/attendance-records/check-in', checkInInput('missing-employee'))
  );

  assert.equal(invalidTimeResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidTimeResponse.body), { error: 'checkInTime must be in HH:MM format' });
  assert.equal(missingEmployeeResponse.statusCode, 404);
  assert.deepEqual(JSON.parse(missingEmployeeResponse.body), { error: 'employee not found' });
});
