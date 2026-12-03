export class ReportValidationError extends Error {}

export function reportFilters(input = {}) {
  const filters = { ...input };
  for (const field of ['from', 'to']) {
    const value = filters[field];
    if (value === undefined) continue;
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
      throw new ReportValidationError(`${field} must be a calendar date in YYYY-MM-DD format`);
    }
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    throw new ReportValidationError('from must not be after to');
  }
  if (filters.departmentId !== undefined && (typeof filters.departmentId !== 'string' || !filters.departmentId.trim())) {
    throw new ReportValidationError('departmentId must not be empty');
  }
  return filters;
}

export function overlapDays(start, end, filters) {
  const first = filters.from && filters.from > start ? filters.from : start;
  const last = filters.to && filters.to < end ? filters.to : end;
  return first > last ? 0 : Math.round((Date.parse(last) - Date.parse(first)) / 86400000) + 1;
}
