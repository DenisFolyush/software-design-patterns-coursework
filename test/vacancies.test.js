import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppHandler } from '../src/app/create-server.js';

function createJsonRequest(url, body) {
  return { method: 'POST', url, async *[Symbol.asyncIterator]() { yield JSON.stringify(body); } };
}

async function invokeHandler(handler, request) {
  const response = { headers: {}, statusCode: undefined, body: undefined,
    end(body) { this.body = body; }, writeHead(statusCode, headers) { this.statusCode = statusCode; this.headers = headers; } };
  await handler(request, response);
  return response;
}

async function createDepartment(handler) {
  const response = await invokeHandler(handler, createJsonRequest('/api/v1/departments', { name: 'Engineering' }));
  return JSON.parse(response.body);
}

function vacancyInput(departmentId, overrides = {}) {
  return { title: 'Software Engineer', departmentId, description: 'Build HRM features.', ...overrides };
}

test('POST /api/v1/vacancies creates an open vacancy', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const response = await invokeHandler(handler, createJsonRequest('/api/v1/vacancies', vacancyInput(department.id)));
  const vacancy = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(vacancy.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...vacancy, id: undefined }, { ...vacancyInput(department.id), status: 'open', id: undefined });
});

test('POST /api/v1/vacancies validates fields and department', async () => {
  const invalidResponse = await invokeHandler(
    createAppHandler(), createJsonRequest('/api/v1/vacancies', vacancyInput('missing-department', { title: ' ' }))
  );
  const departmentResponse = await invokeHandler(
    createAppHandler(), createJsonRequest('/api/v1/vacancies', vacancyInput('missing-department'))
  );

  assert.equal(invalidResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidResponse.body), { error: 'title is required' });
  assert.equal(departmentResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(departmentResponse.body), { error: 'department not found' });
});

test('GET /api/v1/vacancies lists vacancies', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  await invokeHandler(handler, createJsonRequest('/api/v1/vacancies', vacancyInput(department.id)));
  const response = await invokeHandler(handler, { method: 'GET', url: '/api/v1/vacancies' });

  assert.equal(response.statusCode, 200);
  assert.equal(JSON.parse(response.body).length, 1);
});

test('POST /api/v1/applications submits a candidate application for an open vacancy', async () => {
  const handler = createAppHandler();
  const department = await createDepartment(handler);
  const vacancyResponse = await invokeHandler(
    handler, createJsonRequest('/api/v1/vacancies', vacancyInput(department.id))
  );
  const vacancy = JSON.parse(vacancyResponse.body);
  const response = await invokeHandler(handler, createJsonRequest('/api/v1/applications', {
    vacancyId: vacancy.id,
    fullName: 'Ihor Shevchenko',
    email: 'ihor@example.com'
  }));
  const application = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(application.id, /^[0-9a-f-]{36}$/);
  assert.equal(application.status, 'submitted');
  assert.equal(application.vacancyId, vacancy.id);
});

test('POST /api/v1/applications validates candidate data and vacancy', async () => {
  const handler = createAppHandler();
  const invalidResponse = await invokeHandler(handler, createJsonRequest('/api/v1/applications', {
    vacancyId: 'missing', fullName: 'Ihor Shevchenko', email: 'invalid'
  }));
  const missingVacancyResponse = await invokeHandler(handler, createJsonRequest('/api/v1/applications', {
    vacancyId: 'missing', fullName: 'Ihor Shevchenko', email: 'ihor@example.com'
  }));

  assert.equal(invalidResponse.statusCode, 400);
  assert.deepEqual(JSON.parse(invalidResponse.body), { error: 'email must be valid' });
  assert.equal(missingVacancyResponse.statusCode, 404);
  assert.deepEqual(JSON.parse(missingVacancyResponse.body), { error: 'open vacancy not found' });
});
