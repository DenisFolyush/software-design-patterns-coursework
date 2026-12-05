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
