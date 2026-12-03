import { randomUUID } from 'node:crypto';
import { createApplication } from '../domain/create-application.js';
import { VacancyNotFoundError } from '../../vacancies/domain/vacancy-errors.js';

export class SubmitApplicationService {
  constructor(applicationRepository, vacancyRepository) {
    this.applicationRepository = applicationRepository;
    this.vacancyRepository = vacancyRepository;
  }

  async execute(input) {
    const application = createApplication({ id: randomUUID(), ...input });
    const vacancy = await this.vacancyRepository.findById(application.vacancyId);

    if (!vacancy || vacancy.status !== 'open') {
      throw new VacancyNotFoundError('open vacancy not found');
    }

    await this.applicationRepository.save(application);
    return application;
  }
}
