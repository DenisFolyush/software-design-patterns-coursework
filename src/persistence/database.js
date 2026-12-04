import { DatabaseSync } from 'node:sqlite';

export const TABLES = ['departments', 'employees', 'leave_requests', 'attendance', 'work_schedules', 'vacancies', 'applications', 'contracts', 'personnel_orders'];

// JSON preserves domain record shapes; generated columns enforce relational keys.
function table(name, columns = '') {
  return `CREATE TABLE ${name} (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)) CHECK(json_extract(data, '$.id') = id) ${columns});`;
}

const employeeReference = `, employee_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.employeeId')) STORED NOT NULL REFERENCES employees(id) ON DELETE RESTRICT`;
const migrations = [
  table('departments', `, name TEXT GENERATED ALWAYS AS (lower(json_extract(data, '$.name'))) STORED NOT NULL UNIQUE`) +
  table('employees', `, email TEXT GENERATED ALWAYS AS (lower(json_extract(data, '$.email'))) STORED NOT NULL UNIQUE, department_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.departmentId')) STORED NOT NULL REFERENCES departments(id)`) +
  table('leave_requests', employeeReference) +
  table('attendance', employeeReference + `, work_date TEXT GENERATED ALWAYS AS (json_extract(data, '$.workDate')) STORED NOT NULL, UNIQUE(employee_id, work_date)`) +
  table('work_schedules', employeeReference) +
  table('vacancies', `, department_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.departmentId')) STORED NOT NULL REFERENCES departments(id)`) +
  table('applications', `, vacancy_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.vacancyId')) STORED NOT NULL REFERENCES vacancies(id)`) +
  table('contracts', employeeReference) + table('personnel_orders', employeeReference)
];

export function openDatabase(path = ':memory:') {
  const database = new DatabaseSync(path);
  try {
    database.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    database.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)');
    database.exec('BEGIN IMMEDIATE');
    try {
      const version = database.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations').get().version;
      if (version > migrations.length) throw new Error('Database schema is newer than this application');
      migrations.forEach((sql, index) => {
        if (index + 1 <= version) return;
        database.exec(sql);
        database.prepare('INSERT INTO schema_migrations(version) VALUES (?)').run(index + 1);
      });
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}
