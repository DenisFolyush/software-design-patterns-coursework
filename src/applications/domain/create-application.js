import { Application } from './application.js';
import { ApplicationValidationError } from './application-errors.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requiredText(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApplicationValidationError(`${fieldName} is required`);
  }
  return value.trim();
}

export function createApplication({ id, vacancyId, fullName, email }) {
  const normalizedEmail = requiredText(email, 'email').toLowerCase();

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    throw new ApplicationValidationError('email must be valid');
  }

  return new Application({
    id,
    vacancyId: requiredText(vacancyId, 'vacancyId'),
    fullName: requiredText(fullName, 'fullName'),
    email: normalizedEmail
  });
}
