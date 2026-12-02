export class Vacancy {
  constructor({ id, title, departmentId, description, status = 'open' }) {
    this.id = id;
    this.title = title;
    this.departmentId = departmentId;
    this.description = description;
    this.status = status;
    Object.freeze(this);
  }
}
