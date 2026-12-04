# SQLite persistence

`npm start` stores all nine HR record types in `hrms.sqlite` in the working directory. Use Node.js 22.13 or later (the built-in SQLite API is experimental in Node 22).

Override the location with `HRMS_DATABASE_PATH=/absolute/path/hrms.sqlite npm start`. The parent directory must already exist and be writable. Startup fails rather than falling back to volatile storage when the file cannot be opened or a migration fails. Database files and journals are ignored by Git.

Schema migration 1 is applied automatically within a transaction on startup. Applied versions are recorded in `schema_migrations`; subsequent starts do not recreate tables. A database with a newer schema is rejected. The adapter stores domain records as JSON with generated relational keys. SQLite enforces references between employees, departments, documents and vacancies, unique email and department names, and one attendance record per employee/date. Referenced employees cannot be deleted; the server returns `409` for constraint conflicts.

All modules use the same database connection. Contracts and personnel orders now accept repository adapters instead of owning their own storage. Existing handler tests continue to use isolated memory adapters; production composition explicitly selects SQLite. SIGINT/SIGTERM stop the HTTP server before closing the database.

## Existing data and backup

There was no durable store before this migration: records in an already running old process cannot be automatically recovered. Stop the application, deploy this version, then create/import records through existing APIs. There is no automatic import from running memory or schema downgrade.

For a backup, stop the application gracefully and copy the database file to secure storage; restore while stopped. Never commit databases containing personnel data. Automated tests create disposable databases under the OS temporary directory and verify reopen behavior, constraints, HTTP composition and migration idempotence.

SQLite is intended for this single-process coursework application. Repository list queries currently read and filter records in memory; large datasets need indexed query methods and pagination. This change adds persistence, not authentication or historic status reconstruction. Existing API documentation's in-memory limitation still applies to isolated tests, but no longer to `npm start`.
