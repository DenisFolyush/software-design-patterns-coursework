import { readFileSync } from 'node:fs';

const ASSETS = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/assets/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/assets/staff.js': ['staff.js', 'text/javascript; charset=utf-8'],
  '/assets/employee.js': ['employee.js', 'text/javascript; charset=utf-8'],
  '/assets/style.css': ['style.css', 'text/css; charset=utf-8']
};

export function serveWeb(request, response) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (!Object.hasOwn(ASSETS, pathname)) return false;
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { allow: 'GET, HEAD' }); response.end(); return true;
  }
  const [filename, type] = ASSETS[pathname];
  const content = readFileSync(new URL(`../../web/${filename}`, import.meta.url));
  response.writeHead(200, {
    'content-type': type,
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
    'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'referrer-policy': 'no-referrer'
  });
  response.end(request.method === 'HEAD' ? undefined : content);
  return true;
}
