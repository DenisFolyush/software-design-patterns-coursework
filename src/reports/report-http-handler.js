import { ReportValidationError } from './report-filters.js';

const REPORTS = {
  'employees-by-department': 'employeesByDepartment',
  'salary-expenses': 'salaryExpenses',
  'leave-analytics': 'leaveAnalytics'
};

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function reportCsv(result) {
  const rows = Array.isArray(result) ? result : [result];
  if (!rows.length) return '';
  const columns = Object.keys(rows[0]);
  return [columns.map(csvCell).join(','), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\r\n') + '\r\n';
}

export async function handleReport(request, response, service) {
  const url = new URL(request.url, 'http://localhost');
  const name = url.pathname.match(/^\/api\/v1\/reports\/([^/]+)$/)?.[1];
  if (request.method !== 'GET' || !Object.hasOwn(REPORTS, name ?? '')) return false;
  try {
    for (const [key] of url.searchParams) {
      if (!['departmentId', 'from', 'to', 'format'].includes(key) || url.searchParams.getAll(key).length !== 1) {
        throw new ReportValidationError('unknown or repeated report parameter');
      }
    }
    const { format = 'json', ...filters } = Object.fromEntries(url.searchParams);
    if (!['json', 'csv'].includes(format)) throw new ReportValidationError('format must be json or csv');
    const result = await service[REPORTS[name]](filters);
    if (format === 'csv') {
      response.writeHead(200, {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="${name}.csv"`
      });
      response.end(reportCsv(result));
    } else {
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(result));
    }
  } catch (error) {
    if (!(error instanceof ReportValidationError)) throw error;
    response.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ error: error.message }));
  }
  return true;
}
