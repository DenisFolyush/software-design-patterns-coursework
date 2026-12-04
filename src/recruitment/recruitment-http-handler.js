import { RecruitmentError } from './recruitment-errors.js';

export async function handleRecruitment(request, response, services) {
  const url = new URL(request.url, 'http://localhost');
  const vacancy = url.pathname.match(/^\/api\/v1\/vacancies\/([^/]+)(\/close)?$/);
  const application = url.pathname.match(/^\/api\/v1\/applications\/([^/]+)(\/status)?$/);
  const listing = request.method === 'GET' && url.pathname === '/api/v1/applications';
  const readVacancy = request.method === 'GET' && vacancy && !vacancy[2];
  const closeVacancy = request.method === 'POST' && vacancy?.[2];
  const readApplication = request.method === 'GET' && application && !application[2];
  const decision = request.method === 'POST' && application?.[2];
  if (!listing && !readVacancy && !closeVacancy && !readApplication && !decision) return false;
  try {
    const allowed = listing ? ['vacancyId', 'status'] : [];
    for (const [key] of url.searchParams) {
      if (!allowed.includes(key) || url.searchParams.getAll(key).length !== 1) throw new RecruitmentError('unsupported or repeated query parameter');
    }
    let result;
    if (listing) result = await services.applicationQueries.list(Object.fromEntries(url.searchParams));
    if (readVacancy) result = await services.vacancyLifecycle.get(vacancy[1]);
    if (closeVacancy) result = await services.vacancyLifecycle.close(vacancy[1]);
    if (readApplication) result = await services.applicationQueries.get(application[1]);
    if (decision) {
      let body = '';
      for await (const chunk of request) {
        body += chunk;
        if (Buffer.byteLength(body) > 16384) throw new RecruitmentError('decision body exceeds 16 KiB', 413);
      }
      let input;
      try { input = JSON.parse(body); } catch { throw new RecruitmentError('request body must be valid JSON'); }
      result = await services.applicationWorkflow.execute(application[1], input);
    }
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(result));
  } catch (error) {
    if (!(error instanceof RecruitmentError)) throw error;
    response.writeHead(error.status, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ error: error.message }));
  }
  return true;
}
