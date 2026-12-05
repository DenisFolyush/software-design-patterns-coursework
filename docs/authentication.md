# Authentication and roles

Production `npm start` now requires bearer authentication for private API routes. SQLite migration 2 adds users and sessions while preserving migration 1 HR records. There is no default account or password.

## Initial administrator

Set `HRMS_ADMIN_EMAIL` and `HRMS_ADMIN_PASSWORD` in your local shell, then run `npm run auth:bootstrap`. Use a unique password of 12–128 characters. Do not commit or paste credentials into source files or command arguments. Unset the password environment variable afterward. Both bootstrap and startup use `HRMS_DATABASE_PATH` (default `hrms.sqlite`); use the same database path for both commands.

Bootstrap works only if the user table is empty. It creates an admin atomically and cannot overwrite existing accounts. An administrator creates subsequent accounts via the API.

## API

| Method | Path | Behavior |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | `{email, password}` → `{token, expiresAt, user}` |
| GET | `/api/v1/auth/me` | Current user: `{id, email, role, employeeId}` |
| POST | `/api/v1/auth/logout` | Revoke the current token, `204` |
| POST | `/api/v1/users` | Admin only: create `{email, password, role, employeeId?}`, `201` |

Send `Authorization: Bearer <token>` with private requests. Tokens are random 256-bit values; only SHA-256 digests are stored. Sessions expire after eight hours and survive restarts until expiry or logout. Passwords use salted scrypt hashes with timing-safe comparisons. Password hashes never appear in user responses. Login returns the same `401` for an unknown email and a wrong password.

Employee accounts require a unique existing employee ID; HR/admin accounts have no employee link. Duplicate email or employee account returns `409`. Invalid input returns `400`, invalid/missing/expired authentication returns `401`, insufficient permissions returns `403`. Auth request bodies are limited to 16 KiB (`413`). Five attempts per email in 15 minutes trigger `429`; successful login clears that email's counter. The limiter is per process and resets on restart, with a 5,000-key memory cap.

## Access policy

- Public: health, vacancy listing, candidate submission and login.
- Admin: all business operations plus user creation.
- HR: all business operations; cannot create users.
- Employee: own profile, cabinet, salary and documents; own leave requests and submission; read-only own schedules and attendance. Listing these records automatically constrains employeeId to the authenticated employee. Submitting another employee's ID returns `403`. Leave decisions and other HR operations are forbidden.

Protected responses include `Cache-Control: no-store`. Bearer tokens are not cookies; the API does not accept a client-provided role as authorization. New private routes are denied to employee accounts by default.

## Testing and operating boundaries

Production always enables auth in `server.js`. Isolated business-handler tests can build dependencies without authentication; auth tests explicitly enable the same SQLite composition as production. Do not use that test configuration as a public entry point.

Use HTTPS at a reverse proxy before exposing credentials or tokens over a network. This milestone has no web login screen, password reset, account disablement, password rotation or MFA. Public recruitment submissions still need perimeter abuse controls before deployment. HR/admin privileges are broad by design for this coursework version. Expired sessions are pruned at login. API identity is not yet stamped into existing document/recruiting history records.
