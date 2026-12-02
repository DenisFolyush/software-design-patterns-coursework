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

function createGetRequest(url) {
  return { method: 'GET', url };
}

function createPostRequest(url) {
  return { method: 'POST', url };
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

async function createEmployee(
  handler,
  { email = 'olena.kovalenko@example.com', departmentName = 'Engineering' } = {}
) {
  const departmentResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/departments', { name: departmentName })
  );
  const department = JSON.parse(departmentResponse.body);
  const employeeResponse = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/employees', {
      fullName: 'Olena Kovalenko',
      position: 'Software Engineer',
      email,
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

async function submitLeaveRequest(handler, employeeId, overrides = {}) {
  const response = await invokeHandler(
    handler,
    createJsonRequest('/api/v1/leave-requests', leaveRequestInput(employeeId, overrides))
  );

  return JSON.parse(response.body);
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

test('GET /api/v1/leave-requests lists requests and filters them by employee', async () => {
  const handler = createAppHandler();
  const firstEmployee = await createEmployee(handler);
  const secondEmployee = await createEmployee(handler, {
    email: 'ihor.shevchenko@example.com',
    departmentName: 'Human Resources'
  });
  const firstRequest = await submitLeaveRequest(handler, firstEmployee.id);
  await submitLeaveRequest(handler, secondEmployee.id, { leaveType: 'business-trip' });

  const listResponse = await invokeHandler(handler, createGetRequest('/api/v1/leave-requests'));
  const filteredResponse = await invokeHandler(
    handler,
    createGetRequest(`/api/v1/leave-requests?employeeId=${firstEmployee.id}`)
  );

  assert.equal(listResponse.statusCode, 200);
  assert.equal(JSON.parse(listResponse.body).length, 2);
  assert.equal(filteredResponse.statusCode, 200);
  assert.deepEqual(JSON.parse(filteredResponse.body), [firstRequest]);
});

test('GET /api/v1/leave-requests filters requests by status', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const pendingRequest = await submitLeaveRequest(handler, employee.id);
  const approvedRequest = await submitLeaveRequest(handler, employee.id, {
    startDate: '2026-12-21',
    endDate: '2026-12-23'
  });
  await invokeHandler(handler, createPostRequest(`/api/v1/leave-requests/${approvedRequest.id}/approve`));

  const response = await invokeHandler(handler, createGetRequest('/api/v1/leave-requests?status=pending'));

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), [pendingRequest]);
});

test('GET /api/v1/leave-requests rejects an invalid status filter', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createGetRequest('/api/v1/leave-requests?status=cancelled')
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(JSON.parse(response.body), {
    error: 'status must be pending, approved, or rejected'
  });
});

test('POST /api/v1/leave-requests/:id/approve approves a pending leave request', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const leaveRequest = await submitLeaveRequest(handler, employee.id);

  const response = await invokeHandler(
    handler,
    createPostRequest(`/api/v1/leave-requests/${leaveRequest.id}/approve`)
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), { ...leaveRequest, status: 'approved' });
});

test('POST /api/v1/leave-requests/:id/reject rejects a pending leave request', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const leaveRequest = await submitLeaveRequest(handler, employee.id);

  const response = await invokeHandler(
    handler,
    createPostRequest(`/api/v1/leave-requests/${leaveRequest.id}/reject`)
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), { ...leaveRequest, status: 'rejected' });
});

test('POST /api/v1/leave-requests/:id/approve rejects a second decision', async () => {
  const handler = createAppHandler();
  const employee = await createEmployee(handler);
  const leaveRequest = await submitLeaveRequest(handler, employee.id);
  await invokeHandler(handler, createPostRequest(`/api/v1/leave-requests/${leaveRequest.id}/approve`));
  const response = await invokeHandler(
    handler,
    createPostRequest(`/api/v1/leave-requests/${leaveRequest.id}/approve`)
  );

  assert.equal(response.statusCode, 409);
  assert.deepEqual(JSON.parse(response.body), { error: 'leave request has already been decided' });
});

test('POST /api/v1/leave-requests/:id/approve returns 404 for an unknown request', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createPostRequest('/api/v1/leave-requests/missing-request/approve')
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: 'leave request not found' });
});
