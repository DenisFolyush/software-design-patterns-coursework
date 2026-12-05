# Working-time queries

`GET /api/v1/work-schedules` and `GET /api/v1/attendance-records` return arrays of the existing schedule/attendance records. Both support an optional `employeeId` filter. Unknown query keys, repeated filters and empty employee IDs return `400`.

HR and admin may list all records or select an employee. Authenticated employees can read only their own records: omitted employeeId is filled from their account, while another employee ID gives `403`. Employees cannot create schedules, check-in or check-out; these remain HR/admin commands under the existing role policy. Anonymous callers receive `401`.

Creation uses the existing endpoints: `POST /api/v1/work-schedules`, `POST /api/v1/attendance-records/check-in`, `POST /api/v1/attendance-records/:id/check-out`. The browser working-time page calls these operations and reloads the lists after a successful write. Record IDs come from the list, not manual input.

All records persist through the existing SQLite adapters; the memory adapters implement the same list contract. No schema migration is needed. Multiple schedules may exist per employee; this module does not choose an effective schedule or calculate lateness/overtime. Shifts and attendance currently support same-day HH:MM values only; overnight shifts, breaks and timezone conversion are not implemented.
