import { AuthError } from './auth-error.js';

async function jsonBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 16384) throw new AuthError('request body exceeds 16 KiB', 413);
  }
  try { return JSON.parse(body); } catch { throw new AuthError('request body must be valid JSON'); }
}

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
}

// Return true for handled responses; false allows an authorized request onward.
export async function authorizeRequest(request, response, services) {
  const { sessions, users } = services.authentication;
  const url = new URL(request.url, 'http://localhost');
  const method = request.method;
  if (method === 'GET' && ['/api/v1/health', '/api/v1/vacancies'].includes(url.pathname)) return false;
  if (method === 'POST' && url.pathname === '/api/v1/applications') return false;
  try {
    if (method === 'POST' && url.pathname === '/api/v1/auth/login') {
      json(response, 200, await sessions.login(await jsonBody(request)));
      return true;
    }
    const identity = sessions.authenticate(request.headers?.authorization);
    request.authenticatedUser = identity.user;
    response.setHeader?.('cache-control', 'no-store');
    if (method === 'POST' && url.pathname === '/api/v1/auth/logout') {
      sessions.logout(identity.hash);
      response.writeHead(204); response.end(); return true;
    }
    if (method === 'GET' && url.pathname === '/api/v1/auth/me') {
      json(response, 200, identity.user); return true;
    }
    if (url.pathname === '/api/v1/users') {
      if (identity.user.role !== 'admin') throw new AuthError('forbidden', 403);
      if (method === 'POST') { json(response, 201, await users.create(await jsonBody(request))); return true; }
    }
    if (['admin', 'hr'].includes(identity.user.role)) return false;
    const employeeId = identity.user.employeeId;
    const employeeRoute = url.pathname.match(/^\/api\/v1\/employees\/([^/]+)(?:\/(cabinet|salary|documents))?$/);
    if (method === 'GET' && employeeRoute && employeeRoute[1] === employeeId) return false;
    if (method === 'GET' && ['/api/v1/leave-requests', '/api/v1/work-schedules', '/api/v1/attendance-records'].includes(url.pathname)) {
      if (url.searchParams.getAll('employeeId').some((value) => value !== employeeId)) throw new AuthError('forbidden', 403);
      url.searchParams.set('employeeId', employeeId);
      request.url = url.pathname + url.search;
      return false;
    }
    if (method === 'POST' && url.pathname === '/api/v1/leave-requests') {
      const input = await jsonBody(request);
      if (!input || input.employeeId !== employeeId) throw new AuthError('forbidden', 403);
      // Restore the validated body for the existing submission handler.
      request[Symbol.asyncIterator] = async function* () { yield JSON.stringify(input); };
      return false;
    }
    throw new AuthError('forbidden', 403);
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    json(response, error.status, { error: error.message });
    return true;
  }
}
