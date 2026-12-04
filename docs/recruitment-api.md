# Recruitment lifecycle

The existing vacancy creation and candidate submission APIs are extended with review operations:

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/v1/vacancies/:id` | Read one vacancy |
| POST | `/api/v1/vacancies/:id/close` | Change open vacancy to closed |
| GET | `/api/v1/applications` | List candidate applications |
| GET | `/api/v1/applications/:id` | Read a candidate and decision history |
| POST | `/api/v1/applications/:id/status` | Move to interview, accept or reject |

Successful operations return `200` JSON. Lists accept `vacancyId` and `status` query parameters together or individually; missing vacancy matches return an empty list. Status values are `submitted`, `interview`, `accepted`, `rejected`. Empty/invalid statuses, unknown or repeated parameters produce `400`. Other new operations accept no query parameters.

Decision body examples:

```json
{ "status": "interview" }
```

```json
{ "status": "rejected", "reason": "Required experience does not match" }
```

Allowed transitions: `submitted → interview`, `submitted → rejected`, `interview → accepted`, `interview → rejected`. Final decisions are immutable. Rejection requires a nonempty reason; other decisions accept an optional text reason. Each successful transition appends `{from, to, reason, recordedAt}` to `history` using a server UTC timestamp. Legacy applications without history start with an empty history on their first transition. Decision bodies are limited to 16 KiB (`413` otherwise).

Closing a vacancy prevents new submissions and progression to interview/acceptance. Pending candidates may still be rejected after closure. Existing applications are not automatically changed; repeat closure or forbidden transitions return `409`. Missing vacancy/application IDs return `404`; malformed JSON and invalid decision bodies return `400`.

SQLite persists vacancy status and application history through existing JSON record columns. No new schema migration is required. Tests cover HTTP operations, invalid transitions, closed vacancies and reopen behavior.

Acceptance records a recruiting decision only: it does not create an employee or contract automatically. Candidate documents, interviews scheduling, notifications and access control remain separate work. The current API has no identity verification, so history is a workflow record rather than an authenticated audit trail. Deployment must remain local until authorization is implemented. Concurrent decision writes currently have no optimistic locking; use a single reviewer workflow.
