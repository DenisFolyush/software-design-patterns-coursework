import { api, node, card, table, form, display, notify } from './app.js';

async function cabinetView(user) {
  const cabinet = await api(`/api/v1/employees/${encodeURIComponent(user.employeeId)}/cabinet`);
  const root = node('div');
  const grid = node('div', undefined, { class: 'grid' });
  grid.append(card('Мій профіль', node('p', cabinet.employee.fullName),
    node('p', cabinet.employee.position), node('p', cabinet.department?.name ?? 'Відділ не вказано'),
    node('p', cabinet.employee.email), node('p', cabinet.employee.phone)));
  grid.append(card('Контрактна зарплата', node('h1', String(cabinet.salary.totalContractSalary)),
    node('p', `Станом на ${cabinet.salary.asOf}`), node('p', 'Сума активних контрактів. Це не сума виплаченої зарплати.')));
  root.append(grid);
  root.append(card('Мої контракти', table(['Початок', 'Завершення', 'Зарплата', 'Статус'], cabinet.documents.contracts.map((c) => [c.startDate, c.endDate, c.salary, c.status]))));
  root.append(card('Мої кадрові накази', table(['Тип', 'Дата', 'Примітка'], cabinet.documents.orders.map((o) => [o.type, o.effectiveDate, o.details]))));
  return root;
}

async function leaveView(user) {
  const requests = await api('/api/v1/leave-requests');
  const root = node('div');
  root.append(card('Мої заявки', table(['Тип', 'Початок', 'Завершення', 'Статус'], requests.map((r) => [r.leaveType, r.startDate, r.endDate, r.status]))));
  root.append(card('Нова заявка', form([
    { name: 'leaveType', label: 'Тип відсутності', options: [['vacation', 'Відпустка'], ['sick-leave', 'Лікарняний'], ['business-trip', 'Відрядження']] },
    { name: 'startDate', label: 'Початок', type: 'date' }, { name: 'endDate', label: 'Завершення', type: 'date' }
  ], 'Подати заявку', async (body) => {
    if (body.endDate < body.startDate) throw new Error('Завершення має бути не раніше початку.');
    await api('/api/v1/leave-requests', 'POST', { ...body, employeeId: user.employeeId });
    await display(leaveView); notify('Заявку подано. Вона очікує рішення HR.');
  })));
  return root;
}

async function timeView() {
  const [schedules, attendance] = await Promise.all([api('/api/v1/work-schedules'), api('/api/v1/attendance-records')]);
  const root = node('div');
  root.append(card('Мої графіки', table(['Дні', 'Зміна'], schedules.map((s) => [s.workDays.join(', '), `${s.startTime} — ${s.endTime}`]))));
  root.append(card('Моя присутність', table(['Дата', 'Початок', 'Завершення'], attendance.map((r) => [r.workDate, r.checkInTime, r.checkOutTime]))));
  return root;
}

export const employeeViews = { 'Мій кабінет': cabinetView, 'Мої заявки': leaveView, 'Мій графік': timeView };
