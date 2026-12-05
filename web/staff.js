import { api, node, card, table, form, action, display, notify, download } from './app.js';

const employeeOptions = (employees) => employees.map((employee) => [employee.id, `${employee.fullName} · ${employee.position}`]);

async function employeesView() {
  const [employees, departments] = await Promise.all([api('/api/v1/employees'), api('/api/v1/departments')]);
  const root = node('div');
  const editor = node('div');
  root.append(card('Працівники', table(['ПІБ', 'Посада', 'Email', 'Відділ', 'Кадровий стан', 'Дії'], employees.map((employee) => {
    const actions = node('div', undefined, { class: 'actions' });
    actions.append(action('Редагувати', () => {
      editor.replaceChildren(card(`Редагування: ${employee.fullName}`, form([
        { name: 'fullName', label: 'ПІБ', value: employee.fullName },
        { name: 'position', label: 'Посада', value: employee.position },
        { name: 'email', label: 'Email', type: 'email', value: employee.email },
        { name: 'phone', label: 'Телефон', type: 'tel', value: employee.phone },
        { name: 'departmentId', label: 'Відділ', value: employee.departmentId, options: departments.map((d) => [d.id, d.name]) }
      ], 'Зберегти зміни', async (body) => {
        await api(`/api/v1/employees/${employee.id}`, 'PUT', body);
        await display(employeesView); notify('Дані працівника оновлено.');
      }), action('Скасувати', () => editor.replaceChildren())));
      editor.querySelector('input')?.focus();
    }), action('Видалити', async () => {
      if (!confirm(`Видалити запис «${employee.fullName}»? Пов’язані записи можуть заборонити видалення.`)) return;
      await api(`/api/v1/employees/${employee.id}`, 'DELETE'); await display(employeesView);
    }, true));
    return [employee.fullName, employee.position, employee.email, departments.find((d) => d.id === employee.departmentId)?.name ?? '—', employee.employmentStatus ?? 'registered', actions];
  }))));
  root.append(editor);
  root.append(card('Створити відділ', form([{ name: 'name', label: 'Назва відділу' }], 'Створити', async (body) => {
    await api('/api/v1/departments', 'POST', body); await display(employeesView); notify('Відділ створено.');
  })));
  if (departments.length) root.append(card('Додати працівника', form([
    { name: 'fullName', label: 'ПІБ' }, { name: 'position', label: 'Посада' },
    { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Телефон', type: 'tel' },
    { name: 'departmentId', label: 'Відділ', options: departments.map((d) => [d.id, d.name]) }
  ], 'Додати', async (body) => {
    await api('/api/v1/employees', 'POST', body); await display(employeesView); notify('Працівника додано.');
  })));
  return root;
}

async function leaveView() {
  const [requests, employees] = await Promise.all([api('/api/v1/leave-requests'), api('/api/v1/employees')]);
  return card('Заявки на відсутність', table(['Працівник', 'Тип', 'Період', 'Статус', 'Рішення'], requests.map((request) => {
    const actions = node('div', undefined, { class: 'actions' });
    if (request.status === 'pending') for (const [path, title] of [['approve', 'Схвалити'], ['reject', 'Відхилити']]) {
      actions.append(action(title, async () => {
        if (!confirm(`${title} заявку?`)) return;
        await api(`/api/v1/leave-requests/${request.id}/${path}`, 'POST'); await display(leaveView);
      }, path === 'reject'));
    }
    return [employees.find((e) => e.id === request.employeeId)?.fullName ?? request.employeeId, request.leaveType,
      `${request.startDate} — ${request.endDate}`, request.status, actions];
  })));
}

async function recruitmentView() {
  const [vacancies, applications, departments] = await Promise.all([api('/api/v1/vacancies'), api('/api/v1/applications'), api('/api/v1/departments')]);
  const root = node('div');
  root.append(card('Вакансії', table(['Посада', 'Статус', 'Дії'], vacancies.map((vacancy) => [vacancy.title, vacancy.status,
    vacancy.status === 'open' ? action('Закрити вакансію', async () => {
      if (!confirm('Закрити вакансію для нових кандидатур?')) return;
      await api(`/api/v1/vacancies/${vacancy.id}/close`, 'POST'); await display(recruitmentView);
    }) : '—'
  ]))));
  if (departments.length) root.append(card('Нова вакансія', form([
    { name: 'title', label: 'Посада' }, { name: 'description', label: 'Опис' },
    { name: 'departmentId', label: 'Відділ', options: departments.map((d) => [d.id, d.name]) }
  ], 'Створити вакансію', async (body) => { await api('/api/v1/vacancies', 'POST', body); await display(recruitmentView); })));
  root.append(card('Кандидатури', table(['Кандидат', 'Email', 'Вакансія', 'Статус', 'Рішення'], applications.map((candidate) => {
    const actions = node('div', undefined, { class: 'actions' });
    const statuses = candidate.status === 'submitted' ? [['interview', 'Співбесіда'], ['rejected', 'Відхилити']] :
      candidate.status === 'interview' ? [['accepted', 'Прийняти'], ['rejected', 'Відхилити']] : [];
    for (const [status, title] of statuses) actions.append(action(title, async () => {
      const reason = status === 'rejected' ? prompt('Причина відхилення:') : '';
      if (reason === null) return;
      await api(`/api/v1/applications/${candidate.id}/status`, 'POST', { status, reason }); await display(recruitmentView);
    }));
    return [candidate.fullName, candidate.email, vacancies.find((v) => v.id === candidate.vacancyId)?.title ?? candidate.vacancyId, candidate.status, actions];
  }))));
  return root;
}

async function documentsView() {
  const [employees, contracts, orders, departments] = await Promise.all([api('/api/v1/employees'), api('/api/v1/contracts'), api('/api/v1/personnel-orders'), api('/api/v1/departments')]);
  const root = node('div');
  const editor = node('div');
  root.append(card('Контракти', table(['Працівник', 'Період', 'Зарплата', 'Статус', 'Дії'], contracts.map((contract) => [
    employees.find((e) => e.id === contract.employeeId)?.fullName ?? contract.employeeId,
    `${contract.startDate} — ${contract.endDate}`, contract.salary, contract.status,
    contract.status === 'active' ? action('Завершити контракт', () => {
      editor.replaceChildren(card('Завершення контракту', form([
        { name: 'terminationDate', label: 'Останній день контракту', type: 'date', min: contract.startDate, value: contract.endDate }
      ], 'Підтвердити завершення', async (body) => {
        if (!confirm('Завершити контракт? Ця дія змінить розрахунок контрактної зарплати.')) return;
        await api(`/api/v1/contracts/${contract.id}/terminate`, 'POST', body); await display(documentsView);
      }), action('Скасувати', () => editor.replaceChildren())));
      editor.querySelector('input')?.focus();
    }) : '—'
  ]))));
  root.append(editor);
  root.append(card('Накази', table(['Працівник', 'Тип', 'Дата', 'Статус', 'Дії'], orders.map((order) => [
    employees.find((e) => e.id === order.employeeId)?.fullName ?? order.employeeId, order.type, order.effectiveDate, order.status,
    order.status === 'issued' ? action('Виконати наказ', async () => {
      if (!confirm('Виконати наказ і змінити кадровий стан? Звільнення також завершує активні контракти.')) return;
      await api(`/api/v1/personnel-orders/${order.id}/execute`, 'POST'); await display(documentsView); notify('Наказ виконано.');
    }) : `Виконано: ${order.execution?.executedAt ?? '—'}`
  ]))));
  if (!employees.length) { root.append(node('p', 'Спершу додайте працівника.')); return root; }
  root.append(card('Новий контракт', form([
    { name: 'employeeId', label: 'Працівник', options: employeeOptions(employees) },
    { name: 'startDate', label: 'Початок', type: 'date' }, { name: 'endDate', label: 'Завершення', type: 'date' },
    { name: 'salary', label: 'Контрактна зарплата', type: 'number', min: '0.01', step: '0.01' }
  ], 'Створити контракт', async (body) => { await api('/api/v1/contracts', 'POST', { ...body, salary: Number(body.salary) }); await display(documentsView); })));
  root.append(card('Новий кадровий наказ', form([
    { name: 'employeeId', label: 'Працівник', options: employeeOptions(employees) },
    { name: 'type', label: 'Тип', options: [['hire', 'Прийняття'], ['transfer', 'Переведення'], ['dismissal', 'Звільнення']] },
    { name: 'contractId', label: 'Активний контракт цього працівника', options: [['', 'Оберіть контракт'], ...contracts.filter((c) => c.status === 'active').map((c) => [c.id, `${employees.find((e) => e.id === c.employeeId)?.fullName ?? c.employeeId}: ${c.startDate} — ${c.endDate}`])] },
    { name: 'departmentId', label: 'Новий відділ (для переведення)', required: false, options: [['', 'Не змінювати'], ...departments.map((d) => [d.id, d.name])] },
    { name: 'position', label: 'Нова посада (для переведення)', required: false },
    { name: 'effectiveDate', label: 'Дата', type: 'date' }, { name: 'details', label: 'Примітка', required: false }
  ], 'Зареєструвати наказ', async (body) => {
    if (!body.departmentId) delete body.departmentId;
    if (!body.position) delete body.position;
    await api('/api/v1/personnel-orders', 'POST', body); await display(documentsView);
  })));
  return root;
}

async function reportsView() {
  const root = card('HR-звіти');
  const departments = await api('/api/v1/departments');
  const output = node('div');
  root.append(form([
    { name: 'report', label: 'Звіт', options: [['employees-by-department', 'Чисельність за відділами'], ['salary-expenses', 'Контрактні зарплати'], ['leave-analytics', 'Аналітика відсутностей']] },
    { name: 'departmentId', label: 'Відділ', required: false, options: [['', 'Усі відділи'], ...departments.map((d) => [d.id, d.name])] },
    { name: 'from', label: 'З дати', type: 'date', required: false }, { name: 'to', label: 'До дати', type: 'date', required: false }
  ], 'Сформувати', async ({ report, ...filters }) => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    const result = await api(`/api/v1/reports/${report}?${query}`);
    const rows = Array.isArray(result) ? result : [result];
    const columns = rows.length ? Object.keys(rows[0]) : [];
    output.replaceChildren(table(columns, rows.map((row) => columns.map((key) => row[key]))));
    query.set('format', 'csv');
    output.prepend(action('Завантажити CSV', () => download(`/api/v1/reports/${report}?${query}`, `${report}.csv`)));
  }), output, node('p', 'Зарплатний звіт містить суми контрактів, а не фактичні виплати. Відсутності рахуються в календарних днях.'));
  return root;
}

async function usersView(user) {
  if (user.role !== 'admin') return card('Облікові записи', node('p', 'Створення користувачів доступне адміністратору.'));
  const employees = await api('/api/v1/employees');
  return card('Створення облікового запису', form([
    { name: 'email', label: 'Email', type: 'email' }, { name: 'password', label: 'Пароль (12–128 символів)', type: 'password' },
    { name: 'role', label: 'Роль', options: [['employee', 'Працівник'], ['hr', 'HR'], ['admin', 'Адміністратор']] },
    { name: 'employeeId', label: 'Працівник (лише для ролі працівника)', options: [['', 'Без прив’язки'], ...employeeOptions(employees)], required: false }
  ], 'Створити обліковий запис', async (body) => {
    if (body.role !== 'employee') delete body.employeeId;
    await api('/api/v1/users', 'POST', body); await display(usersView); notify('Обліковий запис створено.');
  }));
}

async function timeView() {
  const [employees, schedules, attendance] = await Promise.all([
    api('/api/v1/employees'), api('/api/v1/work-schedules'), api('/api/v1/attendance-records')
  ]);
  const name = (id) => employees.find((e) => e.id === id)?.fullName ?? id;
  const root = node('div');
  root.append(card('Робочі графіки', table(['Працівник', 'Дні', 'Зміна'], schedules.map((s) => [name(s.employeeId), s.workDays.join(', '), `${s.startTime} — ${s.endTime}`]))));
  const editor = node('div');
  root.append(card('Присутність', table(['Працівник', 'Дата', 'Початок', 'Завершення', 'Дії'], attendance.map((record) => [
    name(record.employeeId), record.workDate, record.checkInTime, record.checkOutTime,
    record.checkOutTime ? '—' : action('Відмітити завершення', () => {
      editor.replaceChildren(card('Завершення робочого дня', form([{ name: 'checkOutTime', label: 'Час завершення', type: 'time' }], 'Зберегти', async (body) => {
        await api(`/api/v1/attendance-records/${record.id}/check-out`, 'POST', body); await display(timeView);
      })));
    })
  ]))), editor);
  if (!employees.length) return root;
  root.append(card('Новий графік', form([
    { name: 'employeeId', label: 'Працівник', options: employeeOptions(employees) },
    { name: 'workDays', label: 'Робочі дні (англійською, через кому)', value: 'monday,tuesday,wednesday,thursday,friday' },
    { name: 'startTime', label: 'Початок зміни', type: 'time' }, { name: 'endTime', label: 'Завершення зміни', type: 'time' }
  ], 'Зберегти графік', async (body) => {
    await api('/api/v1/work-schedules', 'POST', { ...body, workDays: body.workDays.split(',').map((day) => day.trim()) }); await display(timeView);
  })));
  root.append(card('Відмітити початок роботи', form([
    { name: 'employeeId', label: 'Працівник', options: employeeOptions(employees) },
    { name: 'workDate', label: 'Дата', type: 'date' }, { name: 'checkInTime', label: 'Час початку', type: 'time' }
  ], 'Зберегти відмітку', async (body) => { await api('/api/v1/attendance-records/check-in', 'POST', body); await display(timeView); })));
  return root;
}

export const staffViews = {
  'Працівники': employeesView, 'Заявки': leaveView, 'Рекрутинг': recruitmentView,
  'Документи': documentsView, 'Робочий час': timeView, 'Звіти': reportsView, 'Користувачі': usersView
};
