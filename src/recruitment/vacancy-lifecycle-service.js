import { Vacancy } from '../vacancies/domain/vacancy.js';
import { RecruitmentError } from './recruitment-errors.js';

export class VacancyLifecycleService {
  constructor(repository) {
    this.repository = repository;
  }

  async get(id) {
    const vacancy = await this.repository.findById(id);
    if (!vacancy) throw new RecruitmentError('vacancy not found', 404);
    return vacancy;
  }

  async close(id) {
    const vacancy = await this.get(id);
    if (vacancy.status !== 'open') throw new RecruitmentError('vacancy is already closed', 409);
    const closed = new Vacancy({ ...vacancy, status: 'closed' });
    await this.repository.save(closed);
    return closed;
  }
}
