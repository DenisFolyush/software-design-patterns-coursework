export class Application {
  constructor({ id, vacancyId, fullName, email, status = 'submitted' }) {
    this.id = id;
    this.vacancyId = vacancyId;
    this.fullName = fullName;
    this.email = email;
    this.status = status;
    Object.freeze(this);
  }
}
