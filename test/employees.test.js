import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppHandler } from '../src/app/create-server.js';

function createJsonRequest(method, url, body) {
  return {
    method,
    url,
    async *[Symbol.asyncIterator]() {
      yield JSON.stringify(body);
    }
  };
}

function createGetRequest(url) {
  return { method: 'GET', url };
}

function createDeleteRequest(url) {
  return { method: 'DELETE', url };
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

async function createDepartment(handler, name = 'Engineering') {
  const response = await invokeHandler(
    handler,
    createJsonRequest('POST', '/api/v1/departments', { name })
  );

  return JSON.parse(response.body);
}

function employeeInput(departmentId, overrides = {}) {
  return {
    fullName: 'Olena Kovalenko',
    position: 'Software Engineer',
    email: 'olena.kovalenko@example.com',
    phone: '+380501234567',
    departmentId,
    ...overrides
  };
}

test('POST /api/v1/employees creates an employee assigned to an existing department', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const input = employeeInput(department.id);
  const response = await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', input));
  const employee = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(employee.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...employee, id: undefined }, { ...input, id: undefined });
});

test('POST /api/v1/employees rejects an unknown department', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createJsonRequest('POST', '/api/v1/employees', employeeInput('missing-department'))
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(JSON.parse(response.body), { error: 'department not found' });
});

test('POST /api/v1/employees requires a department identifier', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createJsonRequest('POST', '/api/v1/employees', employeeInput(' '))
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(JSON.parse(response.body), { error: 'departmentId is required' });
});

test('POST /api/v1/employees rejects an email already assigned to an employee', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const input = employeeInput(department.id);
  await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', input));
  const response = await invokeHandler(
    handler,
    createJsonRequest('POST', '/api/v1/employees', { ...input, fullName: 'Ihor Shevchenko' })
  );

  assert.equal(response.statusCode, 409);
  assert.deepEqual(JSON.parse(response.body), { error: 'email is already in use' });
});

test('GET /api/v1/employees lists created employees', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const input = employeeInput(department.id);
  await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', input));
  await invokeHandler(
    handler,
    createJsonRequest('POST', '/api/v1/employees', { ...input, fullName: 'Ihor Shevchenko', email: 'ihor@example.com' })
  );

  const response = await invokeHandler(handler, createGetRequest('/api/v1/employees'));
  const employees = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.equal(employees.length, 2);
  assert.equal(employees[0].email, input.email);
  assert.equal(employees[1].email, 'ihor@example.com');
});

test('GET /api/v1/employees/:id returns an employee by identifier', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const createResponse = await invokeHandler(
    handler,
    createJsonRequest('POST', '/api/v1/employees', employeeInput(department.id))
  );
  const createdEmployee = JSON.parse(createResponse.body);

  const response = await invokeHandler(handler, createGetRequest(`/api/v1/employees/${createdEmployee.id}`));

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), createdEmployee);
});

test('GET /api/v1/employees/:id returns 404 for an unknown employee', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createGetRequest('/api/v1/employees/missing-employee')
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: 'employee not found' });
});

test('PUT /api/v1/employees/:id updates an employee department and preserves its identifier', async () => {
  const handler = createAppHandler();
  const engineering = await createDepartment(handler, 'Engineering');
  const humanResources = await createDepartment(handler, 'Human Resources');
  const createResponse = await invokeHandler(
    handler,
    createJsonRequest('POST', '/api/v1/employees', employeeInput(engineering.id))
  );
  const createdEmployee = JSON.parse(createResponse.body);
  const updatedInput = employeeInput(humanResources.id, {
    fullName: 'Olena Petrenko',
    email: 'olena.petrenko@example.com'
  });

  const response = await invokeHandler(
    handler,
    createJsonRequest('PUT', `/api/v1/employees/${createdEmployee.id}`, { ...updatedInput, id: 'attacker-selected-id' })
  );
  const updatedEmployee = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.equal(updatedEmployee.id, createdEmployee.id);
  assert.equal(updatedEmployee.departmentId, humanResources.id);
  assert.equal(updatedEmployee.email, updatedInput.email);
});

test('PUT /api/v1/employees/:id rejects an unknown department', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const created = JSON.parse(
    (await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', employeeInput(department.id)))).body
  );
  const response = await invokeHandler(
    handler,
    createJsonRequest('PUT', `/api/v1/employees/${created.id}`, employeeInput('missing-department'))
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(JSON.parse(response.body), { error: 'department not found' });
});

test('PUT /api/v1/employees/:id rejects invalid employee data', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const created = JSON.parse(
    (await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', employeeInput(department.id)))).body
  );
  const response = await invokeHandler(
    handler,
    createJsonRequest('PUT', `/api/v1/employees/${created.id}`, employeeInput(department.id, { email: 'invalid' }))
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(JSON.parse(response.body), { error: 'email must be valid' });
});

test('PUT /api/v1/employees/:id rejects an email used by another employee', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const input = employeeInput(department.id);
  const first = JSON.parse(
    (await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', input))).body
  );
  await invokeHandler(
    handler,
    createJsonRequest('POST', '/api/v1/employees', { ...input, email: 'ihor@example.com', fullName: 'Ihor Shevchenko' })
  );
  const response = await invokeHandler(
    handler,
    createJsonRequest('PUT', `/api/v1/employees/${first.id}`, { ...input, email: 'ihor@example.com' })
  );

  assert.equal(response.statusCode, 409);
  assert.deepEqual(JSON.parse(response.body), { error: 'email is already in use' });
});

test('PUT /api/v1/employees/:id returns 404 for an unknown employee', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const response = await invokeHandler(
    handler,
    createJsonRequest('PUT', '/api/v1/employees/missing-employee', employeeInput(department.id))
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: 'employee not found' });
});

test('DELETE /api/v1/employees/:id removes the employee', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const created = JSON.parse(
    (await invokeHandler(handler, createJsonRequest('POST', '/api/v1/employees', employeeInput(department.id)))).body
  );

  const deleteResponse = await invokeHandler(handler, createDeleteRequest(`/api/v1/employees/${created.id}`));
  const getResponse = await invokeHandler(handler, createGetRequest(`/api/v1/employees/${created.id}`));
  const listResponse = await invokeHandler(handler, createGetRequest('/api/v1/employees'));

  assert.equal(deleteResponse.statusCode, 204);
  assert.equal(deleteResponse.body, undefined);
  assert.equal(getResponse.statusCode, 404);
  assert.deepEqual(JSON.parse(getResponse.body), { error: 'employee not found' });
  assert.deepEqual(JSON.parse(listResponse.body), []);
});

test('DELETE /api/v1/employees/:id returns 404 for an unknown employee', async () => {
  const response = await invokeHandler(
    createAppHandler(),
    createDeleteRequest('/api/v1/employees/missing-employee')
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: 'employee not found' });
});
