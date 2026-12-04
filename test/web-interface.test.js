import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer, createDependencies } from '../src/app/create-server.js';
import { openDatabase } from '../src/persistence/database.js';

function request(server, method, url) {
  return new Promise((resolve, reject) => {
    const response = {
      headersSent: false,
      setHeader() {},
      writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; },
      end(body) { resolve({ status: this.status, headers: this.headers, text: body?.toString() ?? '' }); },
      destroy() { reject(new Error('response destroyed')); }
    };
    server.emit('request', { method, url, headers: {} }, response);
  });
}

test('web entry point and full module graph are served under strict security headers', async () => {
  const server = createAppServer();
  const home = await request(server, 'GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.text, /lang="uk"/);
  assert.match(home.text, /aria-live="polite"/);
  assert.match(home.headers['content-security-policy'], /script-src 'self'/);
  assert.equal(home.headers['x-content-type-options'], 'nosniff');
  assert.equal(home.headers['cache-control'], 'no-store');
  for (const path of ['/assets/app.js', '/assets/staff.js', '/assets/employee.js', '/assets/style.css']) {
    const asset = await request(server, 'GET', path);
    assert.equal(asset.status, 200, path);
    assert.ok(asset.text.length > 0);
    if (path.endsWith('.js')) {
      assert.doesNotMatch(asset.text, /innerHTML|localStorage|sessionStorage/);
      for (const match of asset.text.matchAll(/from '\.\/([^']+)'/g)) {
        assert.equal((await request(server, 'GET', `/assets/${match[1]}`)).status, 200);
      }
    }
  }
  assert.equal((await request(server, 'HEAD', '/')).text, '');
  assert.equal((await request(server, 'POST', '/')).status, 405);
});

test('public web assets never expose repository files or bypass API authorization', async () => {
  const database = openDatabase();
  try {
    const server = createAppServer(createDependencies(database, { authentication: true }));
    assert.equal((await request(server, 'GET', '/')).status, 200);
    for (const path of ['/assets/../../hrms.sqlite', '/assets/unknown.js', '/src/app/server.js', '/api/v1/employees', '/api/v1/reports/salary-expenses']) {
      const response = await request(server, 'GET', path);
      assert.equal(response.status, 401, path);
      assert.doesNotMatch(response.text, /DatabaseSync|CREATE TABLE|password_hash/);
    }
  } finally { database.close(); }
});
