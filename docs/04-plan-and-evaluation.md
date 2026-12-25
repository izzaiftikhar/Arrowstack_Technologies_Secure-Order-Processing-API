# Work plan and rubric map

## 4-week plan (adjust to your real dates)
| Week | Work |
|---|---|
| 1 | Research, requirements, data model, environment |
| 2 | Auth, products, customers, orders, inventory |
| 3 | Edge cases, tests, audit, refinement, mentor review |
| 4 | Final QA, documentation, demo, submission |

## Rubric
| Criterion | Points | Where to look |
|---|---|---|
| Requirements and domain | 15 | 01-requirements.md |
| Technical execution | 25 | src/ |
| Quality and validation | 20 | tests/, evidence/ |
| Problem solving | 15 | 02-design.md decision log |
| Documentation and reproducibility | 10 | README.md |
| Presentation | 10 | 05-presentation-viva.md |
| Creativity and improvement | 5 | CI, metrics, idempotency, Swagger UI |

## Required features
| Feature | Code |
|---|---|
| REST endpoints | src/routes/ |
| Authentication and authorization | src/routes/auth.js, src/middleware/common.js |
| Input validation | src/schemas.js |
| Structured errors | errorHandler in src/middleware/common.js |
| Logging and audit events | src/logger.js, src/services/audit.js |
| Automated tests | tests/api.test.js |

## Extension challenge
- Extra role: staff (warehouse/sales).
- Monitoring: `/api/admin/metrics`.
- Automation: GitHub Actions runs tests on every push.
- Roadmap: 03-validation-limitations.md.
- A measured before/after comparison has not been done.
