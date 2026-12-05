import assert from 'node:assert/strict';
import test from 'node:test';
import { ContractError, ContractService } from '../src/contracts/contract-service.js';
import { PersonnelOrderError, PersonnelOrdersService } from '../src/personnel/orders-service.js';

const employeeRepository = { async findById(id) { return id === 'employee-1' ? { id } : null; } };

test('contracts have an active lifecycle and can be terminated', async () => {
  const service = new ContractService(employeeRepository);
  const contract = await service.create({ employeeId: 'employee-1', startDate: '2026-01-01', endDate: '2026-12-31', salary: 50000 });
  const terminated = await service.terminate(contract.id, '2026-06-30');
  assert.equal(contract.status, 'active');
  assert.equal(terminated.status, 'terminated');
  await assert.rejects(() => service.terminate(contract.id, '2026-07-01'), ContractError);
  await assert.rejects(() => service.create({ employeeId: 'missing', startDate: '2026-01-01', endDate: '2026-12-31', salary: 50000 }), ContractError);
});

test('personnel orders support hire transfer and dismissal', async () => {
  const service = new PersonnelOrdersService(employeeRepository);
  for (const type of ['hire', 'transfer', 'dismissal']) {
    const order = await service.create({ employeeId: 'employee-1', type, effectiveDate: '2026-01-01' });
    assert.equal(order.type, type);
    assert.equal(order.status, 'issued');
  }
  assert.equal((await service.list('employee-1')).length, 3);
  await assert.rejects(() => service.create({ employeeId: 'employee-1', type: 'promotion', effectiveDate: '2026-01-01' }), PersonnelOrderError);
});

test('contracts reject impossible dates, nonnumeric salaries and termination beyond expiry', async () => {
  const service = new ContractService(employeeRepository);
  const input = { employeeId: 'employee-1', startDate: '2026-01-01', endDate: '2026-12-31', salary: 1000 };
  for (const override of [{ startDate: '2026-02-30' }, { endDate: '2026-13-01' }, { salary: true }, { salary: '1000' }]) {
    await assert.rejects(() => service.create({ ...input, ...override }), ContractError);
  }
  const contract = await service.create(input);
  for (const date of ['2026-02-30', '2027-01-01', '2025-12-31']) {
    await assert.rejects(() => service.terminate(contract.id, date), ContractError);
    assert.equal((await service.get(contract.id)).status, 'active');
  }
});

test('personnel orders require real calendar dates and typed details', async () => {
  const service = new PersonnelOrdersService(employeeRepository);
  for (const input of [
    { effectiveDate: '2026-02-30' }, { effectiveDate: '2025-02-29' },
    { effectiveDate: '2026-12-01', details: {} }
  ]) {
    await assert.rejects(() => service.create({ employeeId: 'employee-1', type: 'hire', ...input }), PersonnelOrderError);
  }
  assert.equal((await service.create({ employeeId: 'employee-1', type: 'hire', effectiveDate: '2028-02-29' })).effectiveDate, '2028-02-29');
});
