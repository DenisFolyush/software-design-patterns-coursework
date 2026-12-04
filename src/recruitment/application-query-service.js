import { RecruitmentError } from './recruitment-errors.js';

export const APPLICATION_STATUSES = ['submitted', 'interview', 'accepted', 'rejected'];

export class ApplicationQueryService {
  constructor(repository) {
    this.repository = repository;
  }

  async get(id) {
    const application = await this.repository.findById(id);
    if (!application) throw new RecruitmentError('application not found', 404);
    return application;
  }

  async list({ vacancyId, status } = {}) {
    if (status !== undefined && !APPLICATION_STATUSES.includes(status)) {
      throw new RecruitmentError('invalid application status');
    }
    if (vacancyId !== undefined && !vacancyId.trim()) throw new RecruitmentError('vacancyId must not be empty');
    return (await this.repository.findAll()).filter((application) =>
      (!vacancyId || application.vacancyId === vacancyId) && (!status || application.status === status));
  }
}
