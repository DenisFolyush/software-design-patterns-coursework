import { Vacancy } from './vacancy.js';
import { VacancyValidationError } from './vacancy-errors.js';

function requiredText(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new VacancyValidationError(`${fieldName} is required`);
  }

  return value.trim();
}

export function createVacancy({ id, title, departmentId, description }) {
  return new Vacancy({
    id,
    title: requiredText(title, 'title'),
    departmentId: requiredText(departmentId, 'departmentId'),
    description: requiredText(description, 'description')
  });
}
