import { staffViews } from './staff.js';
import { employeeViews } from './employee.js';

let token;
let user;
let generation = 0;
const content = document.querySelector('#content');

export function node(tag, text, attributes = {}) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

export function notify(message = '', error = false) {
  const notice = document.querySelector('#notice');
  notice.textContent = message;
  notice.classList.toggle('error', error);
}

function signedOut() {
  generation++;
  token = undefined; user = undefined;
  document.querySelector('#workspace').hidden = true;
  document.querySelector('#login-panel').hidden = false;
  document.querySelector('#identity').replaceChildren();
  content.replaceChildren();
  document.querySelector('#navigation').replaceChildren();
}

export async function api(path, method = 'GET', body, format = 'json') {
  const response = await fetch(path, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store'
  });
  const result = response.status === 204 ? null : response.ok && format === 'blob' ? await response.blob() : await response.json();
  if (!response.ok) {
    if (response.status === 401 && token) signedOut();
    throw new Error(result?.error ?? `HTTP ${response.status}`);
  }
  return result;
}

export async function download(path, filename) {
  const blob = await api(path, 'GET', undefined, 'blob');
  const url = URL.createObjectURL(blob);
  const link = node('a', undefined, { href: url, download: filename });
  document.body.append(link);
  link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function table(headers, rows) {
  const wrapper = node('div', undefined, { class: 'scroll' });
  if (!rows.length) { wrapper.append(node('p', 'Записів поки немає.')); return wrapper; }
  const result = node('table');
  const head = node('tr');
  for (const title of headers) head.append(node('th', title, { scope: 'col' }));
  const thead = node('thead'); thead.append(head); result.append(thead);
  const tbody = node('tbody');
  for (const row of rows) {
    const tr = node('tr');
    for (const value of row) {
      const td = node('td');
      if (value instanceof Node) td.append(value); else td.textContent = value ?? '—';
      tr.append(td);
    }
    tbody.append(tr);
  }
  result.append(tbody); wrapper.append(result); return wrapper;
}

export function action(title, callback, danger = false) {
  const button = node('button', title, { type: 'button', ...(danger ? { class: 'danger' } : {}) });
  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await callback(); } catch (error) { notify(error.message, true); }
    finally { button.disabled = false; }
  });
  return button;
}

export function form(fields, submitTitle, submit) {
  const element = node('form');
  for (const field of fields) {
    const label = node('label', field.label);
    const input = node(field.options ? 'select' : 'input', undefined, { name: field.name });
    if (field.options) for (const [value, text] of field.options) input.append(node('option', text, { value }));
    else input.type = field.type ?? 'text';
    input.required = field.required !== false;
    if (field.value !== undefined) input.value = field.value;
    if (field.min !== undefined) input.min = field.min;
    if (field.step !== undefined) input.step = field.step;
    label.append(input); element.append(label);
  }
  const button = node('button', submitTitle, { type: 'submit' }); element.append(button);
  element.addEventListener('submit', async (event) => {
    event.preventDefault(); button.disabled = true;
    try { await submit(Object.fromEntries(new FormData(element))); }
    catch (error) { notify(error.message, true); }
    finally { button.disabled = false; }
  });
  return element;
}

export function card(title, ...children) {
  const section = node('section', undefined, { class: 'card' });
  section.append(node('h2', title), ...children); return section;
}

export async function display(view) {
  const current = ++generation;
  notify(); content.replaceChildren(node('p', 'Завантаження…'));
  try {
    const result = await view(user);
    if (current !== generation || !user) return;
    content.replaceChildren(result);
  } catch (error) {
    if (current === generation && user) { content.replaceChildren(); notify(error.message, true); }
  }
}

document.querySelector('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button'); button.disabled = true;
  try {
    const result = await api('/api/v1/auth/login', 'POST', Object.fromEntries(new FormData(event.target)));
    token = result.token; user = result.user; event.target.reset(); notify();
    document.querySelector('#login-panel').hidden = true;
    document.querySelector('#workspace').hidden = false;
    const identity = document.querySelector('#identity');
    identity.replaceChildren(node('span', `${user.email} · ${user.role} `), action('Вийти', async () => {
      await api('/api/v1/auth/logout', 'POST'); signedOut(); notify('Ви вийшли з облікового запису.');
    }));
    const views = user.role === 'employee' ? employeeViews : staffViews;
    const navigation = document.querySelector('#navigation'); navigation.replaceChildren();
    for (const [title, view] of Object.entries(views)) {
      const button = action(title, async () => {
        for (const sibling of navigation.children) sibling.removeAttribute('aria-current');
        button.setAttribute('aria-current', 'page');
        await display(view);
      }); navigation.append(button);
    }
    navigation.firstElementChild?.click();
  } catch (error) { notify(error.message, true); }
  finally { button.disabled = false; }
});
