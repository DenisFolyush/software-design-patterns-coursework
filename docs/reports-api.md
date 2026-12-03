# HR reports API

All reports use `GET /api/v1/reports/{report}`. Responses default to JSON.

| Report | Result |
| --- | --- |
| `employees-by-department` | Rows containing `departmentId`, `departmentName`, `employeeCount`. Includes departments with no employees. |
| `salary-expenses` | Object containing `activeContractCount`, `totalSalary`. |
| `leave-analytics` | Rows for each leave type and status containing `leaveType`, `status`, `count`, `calendarDays`. |

## Query parameters

- `departmentId`: select employees currently assigned to that department. Unknown IDs return empty results or zero totals.
- `from`, `to`: inclusive calendar dates (`YYYY-MM-DD`). Either bound may be omitted. Invalid calendar dates and reversed ranges return `400`.
- `format`: `json` or `csv`. CSV responses include an attachment filename and quote every cell. Spreadsheet formula prefixes in text are neutralized.

Unknown and repeated parameters return `400` with `{ "error": "..." }`.

```text
GET /api/v1/reports/employees-by-department?departmentId=<id>
GET /api/v1/reports/salary-expenses?from=2026-01-01&to=2026-12-31
GET /api/v1/reports/leave-analytics?from=2026-12-01&to=2026-12-31&format=csv
```

## Calculation rules and limits

Staffing uses the current employee directory, so date bounds do not reconstruct historical staffing. Department selection also uses current assignments.

Salary expenses sum the salary field once for each currently active contract overlapping the selected period. This is a contractual salary total, not payroll paid, a monthly ledger, tax calculation, or prorated expense. Multiple contracts are counted individually. Terminated contracts are excluded even if they were active during part of the period. All amounts must be recorded in the same currency; the current contract model has no currency field.

Leave analytics groups vacation, sick leave, and business trips separately by pending, approved, and rejected status. Days are clipped to the reporting period and count both endpoints, including weekends. Counts include requests with any overlap. Days are request-days: overlapping requests are counted separately. Only approved rows describe approved absences; pending and rejected rows are workflow statistics.

Reports read existing in-memory repositories and do not modify records. They reset with the application and have no historical snapshots. No database schema or migrations exist in this project yet, so this change needs no migration. Access control follows the existing API baseline and is not implemented yet.
