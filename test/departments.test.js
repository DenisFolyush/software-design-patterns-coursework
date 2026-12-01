import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppHandler } from '../src/app/create-server.js';

function createJsonRequest(body) {
  return {
    method: 'POST',
    url: '/api/v1/departments',
    async *[Symbol.asyncIterator]() {
      yield JSON.stringify(body);
    }
  };
}

function createGetRequest() {
  return { method: 'GET', url: '/api/v1/departments' };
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

test('POST /api/v1/departments creates a department', async () => {
  const response = await invokeHandler(createAppHandler(), createJsonRequest({ name: 'Engineering' }));
  const department = JSON.parse(response.body);

  assert.equal(response.statusCode, 201);
  assert.match(department.id, /^[0-9a-f-]{36}$/);
  assert.equal(department.name, 'Engineering');
});

test('POST /api/v1/departments rejects a missing name', async () => {
  const response = await invokeHandler(createAppHandler(), createJsonRequest({ name: ' ' }));

  assert.equal(response.statusCode, 400);
  assert.deepEqual(JSON.parse(response.body), { error: 'name is required' });
});

test('POST /api/v1/departments rejects a duplicate name without case sensitivity', async () => {
  const handler = createAppHandler();
  await invokeHandler(handler, createJsonRequest({ name: 'Engineering' }));
  const response = await invokeHandler(handler, createJsonRequest({ name: 'engineering' }));

  assert.equal(response.statusCode, 409);
  assert.deepEqual(JSON.parse(response.body), { error: 'department name is already in use' });
});

test('GET /api/v1/departments lists created departments', async () => {
  const handler = createAppHandler();
  await invokeHandler(handler, createJsonRequest({ name: 'Engineering' }));
  await invokeHandler(handler, createJsonRequest({ name: 'Human Resources' }));

  const response = await invokeHandler(handler, createGetRequest());

  assert.equal(response.statusCode, 200);
  assert.deepEqual(
    JSON.parse(response.body).map((department) => department.name),
    ['Engineering', 'Human Resources']
  );
});
