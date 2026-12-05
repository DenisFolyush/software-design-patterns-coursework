import test from 'node:test';
import assert from 'node:assert/strict';
import { planOrderExecution } from '../src/personnel/order-execution-policy.js';

const context = {
  order: { id: 'o', employeeId: 'e', contractId: 'c', type: 'hire', status: 'issued', effectiveDate: '2026-01-01' },
  employee: { id: 'e', departmentId: 'd', position: 'Engineer' },
  contracts: [{ id: 'c', employeeId: 'e', status: 'active', startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000 }],
  today: '2026-12-05'
};

test('hire and transfer validate employment transitions without mutating originals', () => {
  const hired = planOrderExecution(context);
  assert.equal(hired.employee.employmentStatus, 'employed');
  assert.equal(context.employee.employmentStatus, undefined);
  const transfer = { ...context, employee: hired.employee, order: { ...context.order, type: 'transfer', departmentId: 'd2', position: 'Lead' }, department: { id: 'd2' } };
  assert.equal(planOrderExecution(transfer).employee.departmentId, 'd2');
  assert.throws(() => planOrderExecution({ ...context, employee: hired.employee }), { status: 409 });
  assert.throws(() => planOrderExecution({ ...transfer, department: null }), { status: 404 });
});

test('dismissal terminates started contracts and cancels future contracts', () => {
  const result = planOrderExecution({ ...context,
    employee: { ...context.employee, employmentStatus: 'employed' },
    order: { ...context.order, type: 'dismissal', effectiveDate: '2026-06-01' },
    contracts: [...context.contracts, { ...context.contracts[0], id: 'future', startDate: '2026-10-01' }]
  });
  assert.equal(result.employee.employmentStatus, 'dismissed');
  assert.equal(result.contracts[0].endDate, '2026-06-01');
  assert.equal(result.contracts[1].status, 'cancelled');
});

test('future, repeated, backdated and unlinked orders are rejected', () => {
  for (const overrides of [
    { order: { ...context.order, effectiveDate: '2027-01-01' } },
    { order: { ...context.order, status: 'executed' } },
    { contracts: [] },
    { employee: { ...context.employee, employmentEffectiveDate: '2026-06-01' } }
  ]) assert.throws(() => planOrderExecution({ ...context, ...overrides }));
});
