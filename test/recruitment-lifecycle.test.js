import test from 'node:test';
import assert from 'node:assert/strict';
import { VacancyLifecycleService } from '../src/recruitment/vacancy-lifecycle-service.js';
import { InMemoryVacancyRepository } from '../src/vacancies/infrastructure/in-memory-vacancy-repository.js';
import { SubmitApplicationService } from '../src/applications/application/submit-application-service.js';
import { InMemoryApplicationRepository } from '../src/applications/infrastructure/in-memory-application-repository.js';
import { ApplicationQueryService } from '../src/recruitment/application-query-service.js';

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
