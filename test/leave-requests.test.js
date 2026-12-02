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

function leaveRequestInput(employeeId, overrides = {}) {
  return {
    employeeId,
    leaveType: 'vacation',
    startDate: '2026-12-14',
    endDate: '2026-12-18',
    ...overrides
  };
}

test('POST /api/v1/leave-requests submits a pending leave request', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const response = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/leave-requests', leaveRequestInput(employee.id))
  );
  const leaveRequest = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(leaveRequest.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...leaveRequest, id: undefined }, {
    ...leaveRequestInput(employee.id),
    status: 'pending',
    id: undefined
  });
});

test('POST /api/v1/leave-requests rejects a request for an unknown employee', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createJsonRequest('/api/v1/leave-requests', leaveRequestInput('missing-employee'))
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: 'employee not found' });
});

test('POST /api/v1/leave-requests validates leave type and date range', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const invalidTypeResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/leave-requests', leaveRequestInput(employee.id, { leaveType: 'unpaid' }))
  );
  const invalidRangeResponse = await invokeHandler(
    handler,
    createJsonRequest(
      '/api/v1/leave-requests',
      leaveRequestInput(employee.id, { startDate: '2026-12-18', endDate: '2026-12-14' })
    )
  );
  const invalidDateResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/leave-requests', leaveRequestInput(employee.id, { startDate: '2026-02-30' }))
  );

  assert.equal(invalidTypeResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidTypeResponse.body), {
    error: 'leaveType must be vacation, sick-leave, or business-trip'
  });
  assert.equal(invalidRangeResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidRangeResponse.body), {
    error: 'endDate must not be before startDate'
  });
  assert.equal(invalidDateResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidDateResponse.body), {
    error: 'startDate must be an ISO date'
  });
});
