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

function workScheduleInput(employeeId, overrides = {}) {
  return {
    employeeId,
    workDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
    startTime: '09:00',
    endTime: '18:00',
    ...overrides
  };
}

test('POST /api/v1/work-schedules creates a work schedule for an employee', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const input = workScheduleInput(employee.id);
  const response = await invokeHandler(handler, createJsonRequest('/api/v1/work-schedules', input));
  const workSchedule = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(workSchedule.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...workSchedule, id: undefined }, { ...input, id: undefined });
});

test('POST /api/v1/work-schedules validates work days and shift times', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const invalidDayResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/work-schedules', workScheduleInput(employee.id, { workDays: ['weekday'] }))
  );
  const invalidTimeResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/work-schedules', workScheduleInput(employee.id, { startTime: '18:00', endTime: '09:00' }))
  );

  assert.equal(invalidDayResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidDayResponse.body), { error: 'workDays must contain valid weekdays' });
  assert.equal(invalidTimeResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidTimeResponse.body), { error: 'endTime must be after startTime' });
});

test('POST /api/v1/work-schedules rejects an unknown employee', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createJsonRequest('/api/v1/work-schedules', workScheduleInput('missing-employee'))
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: 'employee not found' });
});
