# HR Management System

Run `npm run check` for JavaScript syntax and documentation links; `npm test` runs regression tests. Both are configured in GitHub Actions.

Coursework requirements, Use Cases, UML, architecture and demonstration guide: [Project documentation](docs/README.md).

Working-time lists and employee access rules: [Working-time API](docs/working-time-api.md).

The browser interface is served at `/` by `npm start`. Available screens and verification limits: [Web interface](docs/web-interface.md).

Before the first production startup, create an administrator following [Authentication and roles](docs/authentication.md). Private API requests now require a bearer token.

See [Recruitment API](docs/recruitment-api.md) for vacancy closure, candidate lists and review decisions.

Production startup uses SQLite. See [Database setup and migrations](docs/database.md) for configuration and backups.

Employee cabinet and salary queries are documented in [Employee cabinet API](docs/employee-cabinet-api.md).

Report parameters, CSV exports, calculation rules and limitations are documented in [Reports API](docs/reports-api.md).

Human Resource Management System (HRMS) — a course project demonstrating REST API development, object-oriented design, and GoF design patterns.

## Current capability

The initial service boundary is available:

```text
GET /api/v1/health -> 200 {"status":"ok"}
POST /api/v1/employees -> 201 employee record
GET /api/v1/employees -> 200 employee records
GET /api/v1/employees/:id -> 200 employee record
PUT /api/v1/employees/:id -> 200 updated employee record
DELETE /api/v1/employees/:id -> 204 on successful deletion
POST /api/v1/departments -> 201 department record
GET /api/v1/departments -> 200 department records
POST /api/v1/leave-requests -> 201 pending leave request
GET /api/v1/leave-requests -> 200 leave requests
POST /api/v1/leave-requests/:id/approve -> 200 approved leave request
POST /api/v1/leave-requests/:id/reject -> 200 rejected leave request
POST /api/v1/work-schedules -> 201 work schedule
POST /api/v1/attendance-records/check-in -> 201 attendance record
POST /api/v1/attendance-records/:id/check-out -> 200 completed attendance record
POST /api/v1/vacancies -> 201 open vacancy
GET /api/v1/vacancies -> 200 vacancies
POST /api/v1/applications -> 201 candidate application
POST /api/v1/contracts -> 201 personnel contract
GET /api/v1/contracts -> 200 personnel contracts
GET /api/v1/contracts/:id -> 200 personnel contract
POST /api/v1/contracts/:id/terminate -> 200 terminated personnel contract
POST /api/v1/personnel-orders -> 201 personnel order
GET /api/v1/personnel-orders -> 200 personnel orders
GET /api/v1/employees/:id/documents -> 200 employee contracts and orders
GET /api/v1/reports/employees-by-department -> 200 employee counts
GET /api/v1/reports/salary-expenses -> 200 active-contract salary total
GET /api/v1/reports/leave-analytics -> 200 leave-request status counts

Leave requests can be filtered with `employeeId` and `status` query parameters.

Employee create and update requests require a valid `departmentId` returned by the department API.
```

## Run locally

Requires Node.js 22 or later.

```bash
npm start
```

Run the test suite with:

```bash
npm test
```
