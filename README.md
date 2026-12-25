# Secure Order Processing API

REST API for products, customers, orders and inventory, with JWT authentication, role-based access, input validation, database transactions and audit logs.

**Stack:** Node.js 20+, Express, PostgreSQL, Zod, JWT, bcrypt, node:test + Supertest.

## Setup
1. Start PostgreSQL. Either `docker compose up -d`, or with a local install create two databases, `orders` and `orders_test`.
2. `npm install`
3. `cp .env.example .env` (Windows: `copy .env.example .env`). Set your database password, `JWT_SECRET` and admin password.
4. `npm run migrate && npm run seed`
5. `npm start`, then open http://localhost:3000/docs

## Test and demo
- `npm test` (**erases and rebuilds the test database**, so never point it at real data)
- `npm run demo` (with the server running)

## Roles
| Action | Customer | Staff | Admin |
|---|---|---|---|
| Browse products | yes | yes | yes |
| Place orders | own | for any customer | for any customer |
| View orders | own | all | all |
| Change order status | cancel own pending | yes | yes |
| Adjust stock, manage customers | own profile | yes | yes |
| Create/edit products, create staff, audit log, metrics | no | no | yes |

Products can be browsed without logging in.

## Errors
`{ "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": [], "requestId": "..." } }`

400 invalid input, 401 not logged in, 403 not allowed, 404 not found, 409 conflict, 413 too large, 422 product unavailable, 429 too many attempts.

## Folders
`src/` application, `db/` schema, `tests/` automated tests, `scripts/` migrate/seed/demo, `docs/` requirements, design and evidence.
