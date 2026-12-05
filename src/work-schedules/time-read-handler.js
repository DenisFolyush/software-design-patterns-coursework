export async function handleTimeRead(request, response, repositories) {
  const url = new URL(request.url, 'http://localhost');
  if (request.method !== 'GET' || !['/api/v1/work-schedules', '/api/v1/attendance-records'].includes(url.pathname)) return false;
  for (const [key, value] of url.searchParams) {
    if (key !== 'employeeId' || !value.trim() || url.searchParams.getAll(key).length !== 1) {
      response.writeHead(400, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'only one nonempty employeeId filter is supported' })); return true;
    }
  }
  const repository = url.pathname.endsWith('work-schedules') ? repositories.schedules : repositories.attendance;
  const records = await repository.findAll();
  const employeeId = url.searchParams.get('employeeId');
  response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(records.filter((record) => !employeeId || record.employeeId === employeeId)));
  return true;
}
