# Employee cabinet API

The cabinet is a read facade over the employee directory, department directory, contracts, personnel orders and leave requests. It uses the same repositories as the command endpoints and has no separate stored copy of employee data.

## Endpoints

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/v1/employees/:id/cabinet` | Employee profile, department, documents, leave requests and salary summary |
| GET | `/api/v1/employees/:id/salary` | Contract salary summary only |

Both endpoints accept one optional `asOf=YYYY-MM-DD` parameter. The default is the current UTC calendar date. Unknown or repeated parameters, empty values and invalid calendar dates return `400`. An unknown employee returns `404`. Existing employees with no contracts receive a zero salary total and empty contract list.

The overview returns:

```json
{
  "employee": { "id": "employee-id", "departmentId": "department-id" },
  "department": { "id": "department-id", "name": "Engineering" },
  "documents": { "contracts": [], "orders": [] },
  "leaveRequests": [],
  "salary": {
    "asOf": "2026-12-04",
    "totalContractSalary": 0,
    "contracts": []
  }
}
```

The employee and department objects contain their full existing API fields. Only records belonging to the employee in the URL appear in document and leave lists. A missing department is returned as `null`.

## Salary semantics

The total sums salary once per currently active contract whose start/end dates include `asOf`. Multiple qualifying contracts are summed. Terminated contracts are excluded even for dates preceding their termination, because the current model stores current status rather than status history. This is contractual salary information, not paid payroll, taxes, currency conversion or prorated earnings. All contracts must use the same currency convention as the existing contracts API.

## Submitting a leave request

Use the existing `POST /api/v1/leave-requests` with `employeeId`, `leaveType`, `startDate`, and `endDate`. The resulting pending request appears in the employee cabinet on the next read. The cabinet reuses the existing workflow; it does not implement a second submission mechanism.

## Current boundaries

This milestone provides backend cabinet data, not a browser UI. The existing API has no authentication or authorization: the employee ID in the URL is a selector, not verified identity. These endpoints include personal and salary data and must remain local until access control is implemented. Storage remains in memory and resets on restart; no database migration is applicable.

The server composition now passes the instantiated request handler to `node:http`, allowing the documented production entry point to serve requests. A regression test exercises the server request listener directly without requiring TCP permissions.
