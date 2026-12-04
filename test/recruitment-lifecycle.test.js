import test from 'node:test';
import assert from 'node:assert/strict';
import { VacancyLifecycleService } from '../src/recruitment/vacancy-lifecycle-service.js';
import { InMemoryVacancyRepository } from '../src/vacancies/infrastructure/in-memory-vacancy-repository.js';
import { SubmitApplicationService } from '../src/applications/application/submit-application-service.js';
import { InMemoryApplicationRepository } from '../src/applications/infrastructure/in-memory-application-repository.js';
import { ApplicationQueryService } from '../src/recruitment/application-query-service.js';
import { ApplicationWorkflowService } from '../src/recruitment/application-workflow-service.js';
import { createAppHandler } from '../src/app/create-server.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/persistence/database.js';
import { SqliteRepository } from '../src/persistence/sqlite-repository.js';

async function http(handler, method, url, body) {
  const response = { writeHead(status) { this.status = status; }, end(value) { this.body = JSON.parse(value); } };
  await handler({ method, url, async *[Symbol.asyncIterator]() { yield typeof body === 'string' ? body : JSON.stringify(body); } }, response);
  return response;
}

test('closing a vacancy persists its state and stops new applications', async () => {
  const vacancies = new InMemoryVacancyRepository();
  await vacancies.save({ id: 'v', title: 'Engineer', departmentId: 'd', description: 'Work', status: 'open' });
  const service = new VacancyLifecycleService(vacancies);
  assert.equal((await service.close('v')).status, 'closed');
  await assert.rejects(() => service.close('v'), { status: 409 });
  await assert.rejects(() => service.get('missing'), { status: 404 });
  const submit = new SubmitApplicationService(new InMemoryApplicationRepository(), vacancies);
  await assert.rejects(() => submit.execute({ vacancyId: 'v', fullName: 'Olena', email: 'olena@example.com' }));
});

test('application queries isolate vacancies and validate status filters', async () => {
  const repository = new InMemoryApplicationRepository();
  await repository.save({ id: 'a', vacancyId: 'v1', status: 'submitted' });
  await repository.save({ id: 'b', vacancyId: 'v2', status: 'rejected' });
  const service = new ApplicationQueryService(repository);
  assert.equal((await service.get('a')).id, 'a');
  assert.deepEqual(await service.list({ vacancyId: 'v1', status: 'submitted' }), [await service.get('a')]);
  assert.deepEqual(await service.list({ vacancyId: 'missing' }), []);
  await assert.rejects(() => service.get('missing'), { status: 404 });
  await assert.rejects(() => service.list({ status: 'unknown' }), { status: 400 });
});

test('workflow records interview and final decisions and prevents invalid changes', async () => {
  const applications = new InMemoryApplicationRepository();
  const vacancies = new InMemoryVacancyRepository();
  await vacancies.save({ id: 'v', status: 'open' });
  await applications.save({ id: 'a', vacancyId: 'v', status: 'submitted' });
  const service = new ApplicationWorkflowService(applications, vacancies, () => '2026-12-04T12:00:00Z');
  await assert.rejects(() => service.execute('a', { status: 'accepted' }), { status: 409 });
  await assert.rejects(() => service.execute('a', { status: 'rejected' }), { status: 400 });
  await service.execute('a', { status: 'interview' });
  const result = await service.execute('a', { status: 'accepted' });
  assert.equal(result.history.length, 2);
  assert.equal(result.history[0].from, 'submitted');
  assert.equal(result.history[1].recordedAt, '2026-12-04T12:00:00Z');
  await assert.rejects(() => service.execute('a', { status: 'rejected', reason: 'Changed mind' }), { status: 409 });
});

test('closed vacancies allow rejection but prohibit progressing candidates', async () => {
  const applications = new InMemoryApplicationRepository();
  const vacancies = new InMemoryVacancyRepository();
  await vacancies.save({ id: 'v', status: 'closed' });
  await applications.save({ id: 'a', vacancyId: 'v', status: 'submitted' });
  const service = new ApplicationWorkflowService(applications, vacancies);
  await assert.rejects(() => service.execute('a', { status: 'interview' }), { status: 409 });
  assert.equal((await service.execute('a', { status: 'rejected', reason: 'Vacancy closed' })).status, 'rejected');
  for (const input of [null, [], { status: 'other' }, { status: 'rejected', reason: 1 }]) {
    await assert.rejects(() => service.execute('a', input), { status: 400 });
  }
});

test('HTTP recruiting workflow supports list, lookup, decisions and vacancy closure', async () => {
  const handler = createAppHandler();
  const department = (await http(handler, 'POST', '/api/v1/departments', { name: 'HR' })).body;
  const vacancy = (await http(handler, 'POST', '/api/v1/vacancies', { title: 'Engineer', description: 'Work', departmentId: department.id })).body;
  const application = (await http(handler, 'POST', '/api/v1/applications', { vacancyId: vacancy.id, fullName: 'Olena', email: 'olena@example.com' })).body;
  assert.equal((await http(handler, 'GET', `/api/v1/vacancies/${vacancy.id}`)).body.status, 'open');
  assert.equal((await http(handler, 'GET', `/api/v1/applications/${application.id}`)).body.id, application.id);
  assert.equal((await http(handler, 'POST', `/api/v1/applications/${application.id}/status`, { status: 'interview' })).status, 200);
  assert.equal((await http(handler, 'GET', `/api/v1/applications?vacancyId=${vacancy.id}&status=interview`)).body.length, 1);
  assert.equal((await http(handler, 'POST', `/api/v1/vacancies/${vacancy.id}/close`)).status, 200);
  assert.equal((await http(handler, 'POST', `/api/v1/applications/${application.id}/status`, { status: 'accepted' })).status, 409);
  assert.equal((await http(handler, 'GET', '/api/v1/applications/missing')).status, 404);
  assert.equal((await http(handler, 'GET', '/api/v1/applications?status=invalid')).status, 400);
  assert.equal((await http(handler, 'GET', '/api/v1/applications?status=submitted&status=interview')).status, 400);
  assert.equal((await http(handler, 'POST', `/api/v1/applications/${application.id}/status`, '{')).status, 400);
  assert.equal((await http(handler, 'POST', `/api/v1/applications/${application.id}/status`, 'x'.repeat(17000))).status, 413);
});

test('SQLite retains recruiting decisions, history and vacancy closure after reopening', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'hrms-recruitment-'));
  const path = join(directory, 'test.sqlite');
  let database = openDatabase(path);
  try {
    await new SqliteRepository(database, 'departments').save({ id: 'd', name: 'HR' });
    let vacancies = new SqliteRepository(database, 'vacancies');
    let applications = new SqliteRepository(database, 'applications');
    await vacancies.save({ id: 'v', departmentId: 'd', status: 'open' });
    await applications.save({ id: 'a', vacancyId: 'v', status: 'submitted' });
    const workflow = new ApplicationWorkflowService(applications, vacancies);
    await workflow.execute('a', { status: 'interview' });
    await workflow.execute('a', { status: 'accepted' });
    await new VacancyLifecycleService(vacancies).close('v');
    database.close();
    database = openDatabase(path);
    applications = new SqliteRepository(database, 'applications');
    vacancies = new SqliteRepository(database, 'vacancies');
    const restored = await new ApplicationQueryService(applications).get('a');
    assert.equal(restored.status, 'accepted');
    assert.equal(restored.history.length, 2);
    assert.equal((await vacancies.findById('v')).status, 'closed');
    await assert.rejects(() => new ApplicationWorkflowService(applications, vacancies).execute('a', { status: 'interview' }), { status: 409 });
  } finally {
    database.close();
    rmSync(directory, { recursive: true });
  }
});
