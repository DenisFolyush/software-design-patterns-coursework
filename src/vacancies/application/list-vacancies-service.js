export class ListVacanciesService {
  constructor(vacancyRepository) {
    this.vacancyRepository = vacancyRepository;
  }

  async execute() {
    return this.vacancyRepository.findAll();
  }
}
