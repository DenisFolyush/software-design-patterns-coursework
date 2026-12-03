import test from 'node:test';
import assert from 'node:assert/strict';
import { HrReportsService } from '../src/reports/hr-reports-service.js';
import { reportFilters, ReportValidationError } from '../src/reports/report-filters.js';
import { handleReport, reportCsv } from '../src/reports/report-http-handler.js';

const service = new HrReportsService({
  employeeRepository: { async findAll() { return [{ id: 'e1', departmentId: 'd1' }, { id: 'e2', departmentId: 'd2' }]; } },
  departmentRepository: { async findAll() { return [{ id: 'd1', name: 'Engineering' }, { id: 'd2', name: 'HR' }, { id: 'd3', name: 'Empty' }]; } },
  contractService: { async list() { return [
    { employeeId: 'e1', status: 'active', salary: 1000, startDate: '2026-01-01', endDate: '2026-12-31' },
    { employeeId: 'e2', status: 'terminated', salary: 2000, startDate: '2026-01-01', endDate: '2026-06-30' }
  ]; } },
  leaveRequestRepository: { async findAll() { return [
    { employeeId: 'e1', leaveType: 'sick-leave', status: 'approved', startDate: '2026-02-01', endDate: '2026-02-05' },
    { employeeId: 'e2', leaveType: 'vacation', status: 'pending', startDate: '2026-02-01', endDate: '2026-02-10' }
  ]; } }
});

test('staffing includes empty departments and supports department selection', async () => {
  assert.deepEqual((await service.employeesByDepartment()).map((row) => row.employeeCount), [1, 1, 0]);
  assert.equal((await service.employeesByDepartment({ departmentId: 'd1' })).length, 1);
  assert.deepEqual(await service.employeesByDepartment({ departmentId: 'unknown' }), []);
});

test('salary report excludes terminated and out-of-period contracts', async () => {
  assert.deepEqual(await service.salaryExpenses(), { activeContractCount: 1, totalSalary: 1000 });
  assert.equal((await service.salaryExpenses({ departmentId: 'd2' })).totalSalary, 0);
  assert.equal((await service.salaryExpenses({ from: '2027-01-01' })).totalSalary, 0);
});

test('absence analytics clips calendar days to the inclusive reporting period', async () => {
  const rows = await service.leaveAnalytics({ departmentId: 'd1', from: '2026-02-03', to: '2026-02-04' });
  assert.deepEqual(rows.find((row) => row.leaveType === 'sick-leave' && row.status === 'approved'), {
    leaveType: 'sick-leave', status: 'approved', count: 1, calendarDays: 2
  });
  assert.equal(rows.filter((row) => row.count > 0).length, 1);
});

test('report filters reject impossible dates, empty departments and reversed ranges', () => {
  for (const input of [{ from: '2026-02-30' }, { to: 'bad' }, { from: '2026-02-03', to: '2026-02-01' }, { departmentId: '' }]) {
    assert.throws(() => reportFilters(input), ReportValidationError);
  }
});

test('CSV quotes data, escapes quotes and neutralizes spreadsheet formulas', () => {
  assert.equal(reportCsv([{ name: '=SUM(1,2)', note: 'a"b' }]), '"name","note"\r\n"\'=SUM(1,2)","a""b"\r\n');
});

test('HTTP report routes expose JSON and downloadable CSV and validate parameters', async () => {
  for (const [query, status, contentType] of [
    ['', 200, 'application/json'], ['?format=csv', 200, 'text/csv'],
    ['?format=xml', 400, 'application/json'], ['?from=invalid', 400, 'application/json'],
    ['?status=pending', 400, 'application/json'], ['?from=2026-01-01&from=2026-02-01', 400, 'application/json']
  ]) {
    const response = { writeHead(code, headers) { this.code = code; this.headers = headers; }, end(body) { this.body = body; } };
    assert.equal(await handleReport({ method: 'GET', url: `/api/v1/reports/leave-analytics${query}` }, response, service), true);
    assert.equal(response.code, status);
    assert.ok(response.headers['content-type'].startsWith(contentType));
  }
});
