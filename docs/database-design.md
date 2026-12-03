# Database Design

## Schema Overview

The PostgreSQL database is divided into **analytical banking tables** (exposed read-only through the semantic layer) and **application persistence tables** (strictly isolated from the semantic layer).

```mermaid
erDiagram
    customers ||--o{ onboarding_applications : submits
    branches ||--o{ onboarding_applications : processes
    customers ||--o{ transactions : initiates
    branches ||--o{ transactions : settles
    conversations ||--o{ conversation_messages : contains

    customers {
        serial id PK
        varchar customer_code UK
        varchar customer_name
        varchar customer_segment
        varchar email
        varchar city
        date registration_date
        timestamptz created_at
    }

    branches {
        serial id PK
        varchar branch_code UK
        varchar branch_name
        varchar city
        varchar region
        varchar branch_manager
        timestamptz created_at
    }

    onboarding_applications {
        serial id PK
        varchar application_reference UK
        int customer_id FK
        int branch_id FK
        date application_date
        varchar application_status
        varchar rejection_reason
        int processing_days
        timestamptz created_at
    }

    transactions {
        serial id PK
        varchar transaction_reference UK
        int customer_id FK
        int branch_id FK
        date transaction_date
        varchar transaction_type
        numeric transaction_amount
        varchar transaction_status
        varchar currency
        timestamptz created_at
    }
```

## Precision & Indexing Strategy

- **Monetary Accuracy**: `transactions.transaction_amount` uses PostgreSQL `NUMERIC(14, 2)` — never floating-point types.
- **Zero-Denominator Safety**: Rate metrics (`approval_rate`, `rejection_rate`, `failure_rate`) wrap denominators in `NULLIF(COUNT(...), 0)` and `COALESCE(..., 0)`.
- **Analytical Indexes**:
  - Foreign keys: `idx_onboarding_customer_id`, `idx_onboarding_branch_id`, `idx_transactions_customer_id`, `idx_transactions_branch_id`.
  - Temporal & composite filters: `idx_onboarding_application_date`, `idx_onboarding_date_status`, `idx_transactions_date`, `idx_transactions_date_status`.
  - Categorical filters: `idx_customers_segment`, `idx_branches_region`, `idx_onboarding_status`, `idx_transactions_type`, `idx_transactions_status`.

## Deterministic Seed Volume

`apps/backend/src/database/seeds/seed.ts` uses a deterministic Mulberry32 PRNG (`seed = 20260315`) to generate:

| Table | Seeded Rows |
| --- | ---: |
| `branches` | 20 |
| `customers` | 500 |
| `onboarding_applications` | 5,000 |
| `transactions` | 20,000 |

## Read-Only Role Provisioning

`scripts/init-readonly-role.sql` and `apps/backend/drizzle/0000_initial_schema.sql` configure an `analytics_reader` role with `SELECT` privileges exclusively on `customers`, `branches`, `onboarding_applications`, and `transactions`.
