# HRM web interface

After bootstrapping an administrator using [Authentication](authentication.md), run `npm start` and open `http://localhost:3000`. The Node server serves the interface and API on the same origin; no separate build or dependencies are required. Deploy TLS in front of the server before using credentials across a network.

## Available screens

- HR/admin: employee directory, department creation and employee registration.
- HR/admin: leave request list with approve/reject actions and confirmation.
- HR/admin: vacancies, vacancy creation/closure and candidate progression to interview or final decision. Rejection prompts for a reason.
- HR/admin: contract/order lists and registration forms.
- HR/admin: reports with type selection and optional date bounds.
- Admin: account creation with role and employee linkage. HR sees an explanation that this operation requires admin privileges.
- Employee: profile, department, contract salary, contracts and orders; own leave history and a new leave request form.

All forms call existing API operations. API errors appear in an accessible live status region. Submitting buttons are disabled while requests run. Empty lists display a clear empty state. Navigation and table layouts wrap or scroll on narrow screens; fields have labels and keyboard focus styles.

## Sessions and content

Bearer tokens stay only in the JavaScript module's memory and disappear on reload. Reloading requires login again; logout revokes the server session. An expired token returns the interface to login. The API remains authoritative for role and ownership checks. No user-provided content is assigned through HTML parsing; record values use text nodes. Only explicit asset paths are served, with CSP, no-store and no-sniff headers. The interface uses no third-party scripts/fonts.

## Validation and limitations

Automated checks exercise the actual server request listener for asset MIME/security headers, the JS import graph, HEAD/405 behavior, private-file rejection and protected API access. Existing service/API tests cover each operation's business rules. JS files are syntax-checked. A browser engine is unavailable in the current environment, so visual layout and interactive browser flows have not been browser-verified. Manually verify login/logout, keyboard navigation, employee leave submission, HR decisions and narrow-screen tables before release.

HR can now edit employee profile fields and department assignments through prefilled forms, or request deletion with a confirmation. Deleting employees with related SQLite records returns a conflict rather than removing their history. Contract lists include a termination form and confirmation; termination must be within the existing contract period and cannot be repeated. Salaries must be JSON numbers, not strings, and all dates must be real calendar dates.

The working-time screen lists schedules and attendance. HR can register schedules, check-in and check-out; employees get read-only access to their own schedule and attendance lists. The schedule form accepts English weekday names separated by commas. Reports support department/date selection and CSV download using the same bearer session. Changing filters requires generating the report again; the download always uses the last generated filters.

Public candidate submission currently remains API-only. There is no password reset, file upload or interview scheduling UI. Native confirmation/prompt dialogs are used for decisions. Contract salaries retain their existing single-currency convention; reports do not represent paid payroll. Browser visual and end-to-end interaction verification remains outstanding because no browser engine is available in this environment.
