# Validation, limitations and next steps

## How it was validated
11 automated integration tests run against a real PostgreSQL database (`docs/evidence/test-results.txt`), and an end-to-end demo (`docs/evidence/demo-output.txt`). `npm audit` reported no known vulnerabilities when packaged.

## Review step
Before submitting: run tests, run the demo, check the audit log, then ask the mentor to review and note the feedback here.

## Known limitations
- No refresh tokens, logout/revocation, password reset or email verification. OAuth is applied only as the bearer-token concept, with no third-party login.
- A customer record created by staff is not linked if that person later registers; registration returns 409.
- Login rate limit and metrics live in memory and reset on restart.
- Schema is one SQL file, not versioned migrations.
- Payments are not processed. No load testing has been done.
- Docker Compose file and CI workflow have not been run yet.

## Next steps (production roadmap)
- Security: HTTPS behind a proxy, secret manager, refresh tokens, least-privilege database user.
- Scalability (10x): connection pooler, keyset pagination, read replica, queue for emails and payments, shared rate-limit store.
- Governance: retention policy for audit logs, protect them from edits, personal data deletion process.
- Maintainability: migration tool, linting, monitoring and alerts.
