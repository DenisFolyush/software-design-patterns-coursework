import { ApplicationQueryService } from './application-query-service.js';
import { RecruitmentError } from './recruitment-errors.js';

const TRANSITIONS = {
  submitted: ['interview', 'rejected'],
  interview: ['accepted', 'rejected'],
  accepted: [],
  rejected: []
};

export class ApplicationWorkflowService {
  constructor(repository, vacancyRepository, clock = () => new Date().toISOString()) {
    this.repository = repository;
    this.vacancyRepository = vacancyRepository;
    this.queries = new ApplicationQueryService(repository);
    this.clock = clock;
  }

  async execute(id, input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RecruitmentError('request must be an object');
    if (!['interview', 'accepted', 'rejected'].includes(input.status)) throw new RecruitmentError('status must be interview, accepted, or rejected');
    if (input.reason !== undefined && typeof input.reason !== 'string') throw new RecruitmentError('reason must be text');
    const reason = input.reason?.trim() ?? '';
    if (input.status === 'rejected' && !reason) throw new RecruitmentError('rejection reason is required');
    const application = await this.queries.get(id);
    if (!TRANSITIONS[application.status]?.includes(input.status)) throw new RecruitmentError('application transition is not allowed', 409);
    const vacancy = await this.vacancyRepository.findById(application.vacancyId);
    if (!vacancy) throw new RecruitmentError('vacancy not found', 404);
    if (vacancy.status !== 'open' && input.status !== 'rejected') throw new RecruitmentError('vacancy is closed', 409);
    const event = { from: application.status, to: input.status, reason, recordedAt: this.clock() };
    const updated = Object.freeze({ ...application, status: input.status, history: [...(application.history ?? []), event] });
    await this.repository.save(updated);
    return updated;
  }
}
