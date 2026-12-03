# Conversational Data Analyst

**AI-Powered Natural Language Business Intelligence Platform for Banking Analytics**

---

## 1. Project Overview

The **Conversational Data Analyst** enables banking business users to explore onboarding applications, customer segments, branch performance, and transaction metrics using plain English—without writing SQL or understanding database schemas.

Rather than letting an LLM generate unrestricted SQL, the platform enforces a **controlled AI-to-database execution architecture**:

1. User asks a natural-language question (or contextual follow-up).
2. The AI layer (**OpenAI** or deterministic **Mock** provider) translates intent into a structured JSON **Analytical Query Plan** grounded in a centralized **Semantic Dataset Registry**.
3. **Zod** validates the JSON schema and **QueryValidatorService** validates datasets, metrics, dimensions, operators, enums, relationships, and complexity limits.
4. **QueryCompilerService** compiles the validated plan into strictly parameterized PostgreSQL `SELECT` SQL.
5. **QueryExecutorService** runs the query inside a **read-only PostgreSQL transaction** with enforced row limits and statement timeouts.
6. **ResultProcessorService** shapes results into executive narratives, KPI cards, interactive Recharts visualizations (bar & multi-series line charts), and sortable data tables with clipboard copy and CSV export.

---

## 2. Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | React 18 + TypeScript + Vite | Conversational BI SPA |
| Styling | Tailwind CSS + Lucide Icons | Responsive banking dashboard UI |
| Visualization | Recharts | Dynamic bar charts & multi-series line charts |
| Backend | Node.js + NestJS + TypeScript | Modular REST API & orchestration services |
| Database | PostgreSQL 16 | Relational analytical & conversation storage |
| ORM | Drizzle ORM + `pg` | Typed schema, migrations, and connection pooling |
| LLM | OpenAI Node.js SDK + Mock Provider | Interchangeable structured query planning |
| Validation | Zod | Runtime contract & query plan validation |
| Logging & Docs | Pino (`nestjs-pino`) + Swagger / OpenAPI | Structured redacted logging & `/api/docs` |
| Testing | Jest, Supertest, Vitest, React Testing Library, Playwright | Unit, integration, security, component, and E2E tests |

---

## 3. Architecture Overview

```text
React Frontend (Vite + Tailwind + Recharts)
        │  REST API (/api/v1)
        ▼
NestJS Backend (Helmet, CORS, Throttler, Pino, GlobalExceptionFilter)
        │
        ├── AnalyticsService & ResultProcessorService
        ├── ConversationsService (persistent analytical context)
        ├── QueryPlannerService ──► IAIProvider (OpenAI | Mock)
        ├── DatasetRegistryService (Semantic Layer allowlists)
        └── Query Engine
              ├── QueryValidatorService (Zod + allowlist + complexity guard)
              ├── QueryCompilerService  (strictly parameterized SELECT SQL)
              └── QueryExecutorService  (READ ONLY tx + statement_timeout)
                        │
                        ▼
               PostgreSQL Database
```

For deep-dive diagrams and design rationale, see:
- [docs/architecture.md](docs/architecture.md)
- [docs/database-design.md](docs/database-design.md)
- [docs/ai-workflow.md](docs/ai-workflow.md)
- [docs/api-documentation.md](docs/api-documentation.md)

---

## 4. Folder Structure

```text
conversational-data-analyst/
├── apps/
│   ├── backend/
│   │   ├── drizzle/                  # SQL migrations & Drizzle journal
│   │   ├── src/
│   │   │   ├── common/               # Exceptions, global filter, prompt sanitizer
│   │   │   ├── config/               # Zod-validated env configuration
│   │   │   ├── database/             # Drizzle schema, pools, migrate & seed scripts
│   │   │   └── modules/
│   │   │       ├── ai/               # IAIProvider, OpenAI, Mock, prompts, planner
│   │   │       ├── analytics/        # Controller, service, ResultProcessor, DTOs
│   │   │       ├── conversations/    # Persistent conversation & context storage
│   │   │       ├── health/           # Health probe endpoint
│   │   │       ├── query-engine/     # Validator, SQL compiler, read-only executor
│   │   │       └── semantic-layer/   # Dataset registry, metrics, dimensions
│   │   └── test/                     # Supertest integration & security tests
│   └── frontend/
│       ├── e2e/                      # Playwright E2E spec
│       └── src/
│           ├── app/                  # Root App component
│           ├── components/           # Chat, Charts, Tables, KPI, Common UI
│           ├── features/analytics/   # useAnalyticsChat state hook
│           ├── services/             # Typed API client & analytics endpoints
│           └── utils/                # Formatters, CSV & TSV exporters
├── packages/
│   └── shared/                       # Shared Zod schemas & TypeScript contracts
├── docs/                             # Architecture, DB, AI, and API docs
├── scripts/                          # PostgreSQL read-only role init SQL
├── docker-compose.yml                # One-command PostgreSQL 16 setup
├── .env.example
└── package.json
```

---

## 5. Prerequisites

- **Node.js** `>= 20.0.0` and **npm** `>= 10.0.0`
- **PostgreSQL 16** (via Docker Desktop `docker compose up -d`, or a local PostgreSQL installation)
- Optional: An **OpenAI API key** (`OPENAI_API_KEY`) to run in real LLM mode (not required for `AI_PROVIDER=mock`).

---

## 6. Installation Instructions

```bash
git clone <repository-url>
cd conversational-data-analyst
npm install
npm run build:shared
```

---

## 7. Environment Setup

Copy `.env.example` to `.env` at the repository root:

```bash
cp .env.example .env
```

Key variables:
- `DATABASE_URL` — Primary PostgreSQL connection string.
- `READONLY_DATABASE_URL` — Optional dedicated read-only analytical connection (created automatically when using `docker-compose.yml`).
- `AI_PROVIDER` — `mock` (default, deterministic, no API key needed) or `openai`.
- `OPENAI_API_KEY` & `OPENAI_MODEL` — Used when `AI_PROVIDER=openai`.
- `QUERY_TIMEOUT_MS` (default `10000`) & `MAX_QUERY_ROWS` (default `500`).

Never commit `.env` or API credentials.

---

## 8. Database Creation

### Option A: Docker Compose (Recommended)

Starts PostgreSQL 16 and provisions both the `conversational_analytics` database and the restricted `analytics_reader` read-only role:

```bash
docker compose up -d
```

### Option B: Local PostgreSQL

Create the database manually:

```sql
CREATE DATABASE conversational_analytics;
```

Optionally apply `scripts/init-readonly-role.sql` to create the dedicated read-only role. (Even without a separate role, `QueryExecutorService` enforces `BEGIN TRANSACTION READ ONLY` on every analytical query.)

---

## 9. Migration Instructions

Apply the Drizzle SQL schema migrations and analytical indexes:

```bash
npm run db:migrate
```

---

## 10. Seed Data Instructions

Populate deterministic synthetic banking data (**20 branches**, **500 customers**, **5,000 onboarding applications**, **20,000 transactions**):

```bash
npm run db:seed
```

Re-running `npm run db:seed` cleanly resets and reproduces the exact same dataset.

---

## 11. Backend Startup

```bash
npm run dev:backend
```

- API Base URL: `http://localhost:3000/api/v1`
- Swagger / OpenAPI Docs: `http://localhost:3000/api/docs`
- Health Check: `http://localhost:3000/api/v1/health`

---

## 12. Frontend Startup

In a separate terminal:

```bash
npm run dev:frontend
```

- Frontend URL: `http://localhost:5173`

---

## 13. OpenAI Configuration

To switch from Mock mode to real OpenAI Structured Outputs:

1. Update `.env`:
   ```env
   AI_PROVIDER=openai
   OPENAI_API_KEY=sk-...
   OPENAI_MODEL=gpt-4o-mini
   ```
2. Restart the backend (`npm run dev:backend`).
3. Both providers flow through the exact same Zod validation, Semantic Registry validation, SQL compiler, and read-only PostgreSQL executor.

---

## 14. Mock Provider Configuration

Mock mode is enabled out of the box (`AI_PROVIDER=mock`) and requires no external API keys. It deterministically generates validated `AnalyticalQueryPlan` structures for all 10 primary banking use cases, variations, unsupported/clarification responses, and contextual follow-ups, executing live queries against PostgreSQL.

---

## 15. Sample Questions

Try these built-in banking analytics questions (and follow-ups):

1. *Show monthly onboarding applications by customer segment.*
   - Follow-up: *Only show SME.*
   - Follow-up: *Show it as a bar chart.*
2. *Which branches have the highest rejection rate?*
3. *Compare retail and SME onboarding volumes.*
4. *Show the top five customers by transaction value.*
5. *What is the total transaction value this month?*
6. *Show monthly transaction trends for the last six months.*
7. *Which customer segment has the highest approval rate?*
8. *Compare application rejection rates across branches.*
9. *Show the average onboarding processing time by branch.*
10. *Which branches have the highest transaction volumes?*

---

## 16. Testing Instructions

Run all unit & component tests across the monorepo:

```bash
npm test
```

Run specific suites:

```bash
# Backend Jest unit tests (validator, SQL compiler, mock planner, result processor)
npm run test:backend

# Backend Supertest API & security integration tests
npm run test:backend:e2e

# Frontend Vitest + React Testing Library tests
npm run test:frontend

# Full monorepo TypeScript typecheck & production builds
npm run typecheck
npm run build

# Playwright E2E tests (requires backend + frontend running)
npm run test:e2e
```

---

## 17. Security Considerations

- **No Raw LLM SQL**: LLM output is strictly constrained to declarative JSON query plans validated by Zod and Semantic Registry allowlists.
- **Parameterized SQL Only**: User filter values are never concatenated into SQL strings; all values bind via PostgreSQL positional parameters (`$1, $2, ...`).
- **Read-Only Database Execution**: Dedicated `analytics_reader` role support plus mandatory `BEGIN TRANSACTION READ ONLY` and `SET LOCAL statement_timeout`.
- **Prompt Injection Defense**: Explicit system/data prompt boundaries plus `normalizeAndInspectQuestion` rejecting DDL/DML and prompt-override patterns before LLM invocation.
- **API Hardening**: `helmet`, strict CORS, 100 KB payload limit, rate limiting (`@nestjs/throttler`), sanitized error responses (never leaking SQL or stack traces), and redacted Pino logs.

---

## 18. Assumptions

1. Scoped to a single banking organization with synthetic, non-PII demonstration data.
2. PostgreSQL is the primary relational store.
3. Supports three predefined semantic datasets (`onboarding`, `transactions`, `customers_branches`) rather than arbitrary schema discovery.
4. Uses session-scoped `X-Session-Id` ownership for local/demo conversations; full enterprise SSO/RBAC is outlined under Productionization Strategy.

---

## 19. Completed Functionality

- Monorepo (`@cda/shared`, `@cda/backend`, `@cda/frontend`) with strict TypeScript throughout.
- Drizzle ORM banking schema, SQL migration, indexes, and deterministic 25,520-row seed generator.
- Centralized Semantic Layer (`DatasetRegistryService`) with 3 datasets, 14 business metrics, and 25 dimensions.
- Interchangeable `OpenAIQueryPlannerService` and `MockQueryPlannerService` behind `IAIProvider`.
- Secure Query Engine (`QueryValidatorService`, `QueryCompilerService`, `QueryExecutorService`).
- Dynamic visualization engine supporting KPI cards, bar charts, multi-series line charts, combined table+bar views, sortable tables, clipboard copy, and CSV export.
- Persistent conversation history with follow-up filter and visualization refinement.
- 42 passing automated tests (Jest unit, Supertest integration/security, React Testing Library) + Playwright E2E spec.

---

## 20. Known Limitations

- Single-tenant session identification (`X-Session-Id`) rather than full OAuth2/OIDC authentication.
- Mock AI provider covers structured rules for banking queries and common follow-ups; nuanced open-ended phrasing is best handled by switching `AI_PROVIDER=openai`.
- Analytical aggregations run directly on the operational PostgreSQL instance without a Redis caching layer.

---

## 21. Productionization Strategy

- **Scalability**: Serve the Vite frontend via CDN; scale NestJS statelessly behind a load balancer; route read-only analytical pools to PostgreSQL read replicas or an analytical warehouse; add Redis for query result caching and distributed rate limiting.
- **Security**: Integrate OAuth2 / OIDC authentication, RBAC, PostgreSQL Row-Level Security (RLS) for branch/region/tenant isolation, KMS-managed secrets, PII masking, and immutable compliance audit logs.
- **AI Governance**: Version semantic metadata and prompt templates; log query plan audit trails and token consumption; evaluate LLM query accuracy continuously against a regression benchmark; gate sensitive queries with approval policies.
- **Reliability & Monitoring**: Export OpenTelemetry traces, Prometheus metrics (LLM latency, SQL execution duration, validation rejection rates), centralized log aggregation, CI/CD pipelines, and automated backups/DR drills.
