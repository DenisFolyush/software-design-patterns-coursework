# Executable personnel orders

Registration remains `POST /api/v1/personnel-orders`. HR/admin can now execute a registered order with `POST /api/v1/personnel-orders/:id/execute` (no body required). Success returns `200` with the persisted order and execution summary. Employee accounts receive `403`; unauthenticated requests receive `401` in production.

## Registration fields

Existing fields: employeeId, type (`hire`, `transfer`, `dismissal`), effectiveDate and optional details. New optional registration fields are contractId, departmentId and position. Execution requires a contractId belonging to the same employee, currently active and covering effectiveDate. Transfer additionally requires a real target departmentId and nonempty position. Registration may store a draft without these fields; execution will reject incomplete drafts. Old issued orders without linkage remain readable; register a new linked order to execute the workflow.

## Effects

| Type | Preconditions | Atomic changes |
| --- | --- | --- |
| hire | registered or dismissed employee, owned active contract | employmentStatus becomes employed |
| transfer | employed employee, target department and position | departmentId and position change |
| dismissal | employed employee, owned covering contract | employmentStatus becomes dismissed; all owned active contracts are terminated or cancelled |

Started active contracts end at the earlier of their existing endDate and dismissal date; active contracts starting after dismissal become cancelled, preserving their planned dates. Salary summaries already exclude non-active contracts. No employee or contract row is deleted. A later hire requires a new active covering contract.

Legacy employee records without employmentStatus are treated as registered. Execution writes employmentEffectiveDate. Profile editing preserves these controlled fields and cannot spoof them. Future-dated orders cannot execute early; dates earlier than the employee's last employment change are rejected. Same-day changes are allowed in execution order. There is no scheduled background worker or automatic employment-expiry process.

Executed orders are immutable under this API: a second execution returns `409`. Each records execution.actorId from the authenticated session, executedAt in UTC, employee before/after summaries and before/after contract records. Client body actor IDs are ignored. Unknown orders return `404`, invalid linkage/date returns `400`, invalid employment transitions return `409`.

## Atomicity and storage

Execution reads state and applies all writes synchronously inside `BEGIN IMMEDIATE` / COMMIT in SQLite. Any failure rolls back employee, contract and order changes; two executions cannot both observe the same issued order. This guarantee applies to this command, not all other existing workflows. Existing JSON columns store new fields, so no SQL schema migration is required.

Execution requires SQLite. Memory-only handler composition returns `503` for execute; isolated policy tests cover business rules and SQLite tests cover transaction rollback/reopen. Production always uses SQLite. Actor is null only in test compositions without authentication.

## UI and remaining boundaries

The Documents screen selects a contract and optional transfer destination, registers an issued order and offers a confirmed Execute action. The employee list shows the employment state. Select the contract belonging to the selected employee; the server rejects mismatches.

Employment state does not disable the user account. Dismissed staff can still read historical documents, and existing leave/time endpoints have no employment-status eligibility policy. Direct HR profile edits and standalone contract termination remain independent commands; they do not generate orders automatically. There are no electronic signatures, document attachments or legal compliance guarantees. Browser visual testing is still pending.
