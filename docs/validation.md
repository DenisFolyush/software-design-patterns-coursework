# API validation and automated checks

`npm run check` checks syntax of server, browser, test and utility JS files and local Markdown link targets. `npm test` runs the complete Node test suite. GitHub Actions runs both for pull requests and pushes to main on Node 22.22.1; no dependency installation is necessary. The workflow has read-only repository permission and does not deploy or merge.

## Request boundaries

General business JSON commands require a top-level object and allow at most 64 KiB of bytes, counted before decoding. Invalid JSON, null, scalar and array bodies return `400`; excessive payloads return `413`. Buffer chunks are combined before UTF-8 decoding, including split multibyte characters. Authentication and recruiting-decision routes retain their separate 16 KiB limits.

Creation endpoints generate record IDs on the server; supplied IDs cannot replace existing records. Employee update preserves the URL identifier. Personnel order dates must be real calendar dates; provided details must be text. Contract and order lists match their exact collection paths and accept only one nonempty employeeId filter.

SQLite FK/uniqueness conflicts are returned as generic `409` by the actual server wrapper. Unexpected application errors return generic `500` without SQL or internal details. Production authentication runs before private command parsing. Tests exercise the real server request listener and stream-shaped requests with SQLite and authentication enabled; they do not open TCP sockets or prove network/proxy behavior.

## Remaining boundaries

This milestone does not impose field-length limits on every domain field, content-type negotiation, network timeouts or a global public-endpoint rate limiter. Business workflow read/validate/save operations still lack optimistic concurrency. Browser E2E and diagram rendering remain unverified. Local CI commands passed before publication; successful execution on GitHub requires the hosted workflow run to finish.
