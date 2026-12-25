# Architecture and data model

```mermaid
flowchart LR
  Client --> Logger[Request ID + log] --> Sec[Helmet, size limit] --> Auth[JWT + role] --> Val[Zod validation] --> Route --> Service --> DB[(PostgreSQL)]
```

```mermaid
erDiagram
  users ||--o| customers : "may be"
  customers ||--o{ orders : places
  orders ||--|{ order_items : contains
  products ||--o{ order_items : "sold as"
  products ||--o{ inventory_movements : tracks
  users ||--o{ audit_logs : causes
```

Order lifecycle: `pending -> paid -> shipped -> delivered`. `pending` and `paid` can also become `cancelled`, which returns stock.

## Decision log
| Decision | Why | Trade-off |
|---|---|---|
| Plain SQL with `pg`, no ORM | Transactions and row locks are visible and explainable | More code to write |
| `SELECT ... FOR UPDATE`, products locked in id order | Prevents overselling and deadlocks | Orders for one popular product queue up |
| Price copied into `order_items` | Later price changes do not alter old orders | Some duplication |
| Integer money | No floating point rounding errors | Client formats the value |
| Role read from the database on each request | Role changes apply at once | One extra query |
| 404 for other customers' records | Ids cannot be probed | Less descriptive |
| Audit row written in the same transaction | A change and its record cannot diverge | Slightly longer transactions |
| Products are deactivated, not deleted | Order history stays valid | Table keeps old rows |
