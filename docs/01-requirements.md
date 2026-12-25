# Requirements

## Problem
A small retailer handling orders by hand can oversell stock, cannot tell who changed what, and exposes customer data to anyone with access.

## Stakeholders
- Primary: operations manager (admin). Also warehouse/sales staff and customers.
- Decision enabled: what can be sold now, what needs restocking, who changed an order.

## Scope
In: products, customers, orders, inventory, authentication, roles, audit log.
Out: payment gateway ("paid" is set by staff), shipping providers, email, tax, multiple currencies, web frontend.

## Inputs, outputs, constraints
- Inputs: JSON requests. Outputs: JSON responses, audit and request logs.
- Money is stored as integers in the smallest currency unit. Request bodies are limited to 50 KB. Passwords are 8-72 characters.

## Success metrics and acceptance criteria
| Metric | Target | Evidence |
|---|---|---|
| Overselling under concurrent orders | 0 | test "concurrent orders never oversell" |
| Failed orders leaving partial data | 0 | test "transaction rolls back fully" |
| Duplicate orders from retries with the same key | 0 | test "Idempotency-Key" |
| Protected actions reachable by the wrong role | 0 of those tested | authorization tests |
| Automated tests passing | 100% | docs/evidence/test-results.txt |

## Delivery checklist
- [x] Source code and version control
- [x] Requirements, design and decision log
- [x] Tests and demo evidence
- [x] README
- [x] Presentation outline and demo script
- [ ] Push to GitHub and record a demo video (intern)
- [ ] Mentor review and record feedback (intern)
