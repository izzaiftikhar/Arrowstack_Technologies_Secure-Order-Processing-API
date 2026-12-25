# Presentation outline (about 5 minutes)
1. Problem: overselling, no accountability, exposed data.
2. Users: admin, staff, customer.
3. Architecture and data model (02-design.md).
4. Live demo: `/docs`, log in, order, fail on low stock, cancel, audit log.
5. Proof: `npm test`, concurrency test.
6. Limitations and next steps.

# Viva answers
**What problem, and how is success defined?** Reliable order handling: no overselling, no partial orders, every change traceable.

**Biggest design decision?** Doing order creation in one transaction with row locks.

**How was quality validated?** Integration tests on real PostgreSQL covering success, failure, permission and concurrency cases, plus a demo run.

**Edge cases?** Low stock, duplicate items, retries, inactive products, invalid status changes, malformed JSON, other users' orders.

**10x load?** Connection pooler, keyset pagination, read replica, queue for slow work, shared rate-limit store, then load test.

**For a non-technical person?** It is a careful shop clerk: checks who you are, never sells what is not on the shelf, and writes down every change.

**Hardest part?** Answer from your own experience after you have run and changed the code.

# Resume line
Built a secure order processing REST API (Node.js, PostgreSQL, JWT) with role-based access, transactional inventory and 11 automated tests.

# LinkedIn post draft
I built a Secure Order Processing API for my ArrowStack backend internship. The part I learned most from: stopping two customers from buying the last item at the same time, using database transactions and row locks. #BackendDevelopment #NodeJS #PostgreSQL
