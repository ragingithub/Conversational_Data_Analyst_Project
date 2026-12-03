# System Architecture

## Overview

The **Conversational Data Analyst** implements a controlled, three-tier AI-to-database execution architecture designed for enterprise banking analytics. Rather than allowing an LLM to generate or execute unrestricted SQL, the system enforces a strict **Semantic Layer → Structured Query Plan → Zod + Registry Validation → Parameterized SQL Compiler → Read-Only Execution** pipeline.

## High-Level Data Flow

```mermaid
flowchart TD
    UI[React + TypeScript Frontend] -->|REST JSON /api/v1| API[NestJS Controllers & Guards]
    API --> AS[AnalyticsService]
    AS --> CS[ConversationsService]
    AS --> QP[QueryPlannerService]
    QP --> SAN[Prompt Sanitizer]
    QP --> SR[Semantic Layer / DatasetRegistry]
    QP --> AI{IAIProvider}
    AI -->|AI_PROVIDER=openai| OAI[OpenAIQueryPlannerService]
    AI -->|AI_PROVIDER=mock| MOCK[MockQueryPlannerService]
    OAI --> ZOD[Zod QueryPlanResultSchema]
    MOCK --> ZOD
    ZOD --> QV[QueryValidatorService]
    QV --> QC[QueryCompilerService]
    QC --> QE[QueryExecutorService]
    QE -->|BEGIN TRANSACTION READ ONLY + statement_timeout| PG[(PostgreSQL)]
    PG --> RP[ResultProcessorService]
    RP --> NAR[AI Narrative Generator]
    NAR --> UI
```

## Non-Negotiable Security Boundaries

1. **Zero LLM SQL Execution**: The LLM returns a structured JSON `AnalyticalQueryPlan` validated by Zod (`@cda/shared`) and then validated again by `QueryValidatorService` against the allowlisted `DatasetRegistryService`.
2. **Allowlist-Only Compilation**: `QueryCompilerService` constructs SQL using exclusively hardcoded SQL expressions from `DatasetRegistryService`. User-provided filter values are always bound as positional PostgreSQL parameters (`$1, $2, ...`).
3. **Defense-in-Depth Read-Only Execution**:
   - Dedicated `READONLY_DATABASE_URL` pool support backed by PostgreSQL role `analytics_reader` (`SELECT`-only grants on analytical tables, zero grants on `conversations` tables).
   - Every analytical query executes inside `BEGIN TRANSACTION READ ONLY` with `SET LOCAL statement_timeout = <QUERY_TIMEOUT_MS>`.
4. **Error Sanitization**: `GlobalExceptionFilter` converts internal exceptions into `{ success: false, error: { code, message } }`, never exposing SQL statements, stack traces, or credentials.
5. **Transport & API Controls**: `helmet`, strict CORS (`FRONTEND_URL`), 100 KB request body limit, `@nestjs/throttler` rate limiting, and Pino log redaction.

## Module Responsibilities

| Module | Responsibility |
| --- | --- |
| `@cda/shared` | Shared Zod query plan schemas, API DTOs, visualization contracts |
| `semantic-layer` | Centralized dataset registry, metrics, dimensions, allowed joins |
| `ai` | `IAIProvider` abstraction, OpenAI Structured Outputs provider, deterministic Mock provider, prompt templates |
| `query-engine` | `QueryValidatorService`, `QueryCompilerService`, `QueryExecutorService` |
| `analytics` | Pipeline orchestration (`AnalyticsService`), chart/KPI/table shaping (`ResultProcessorService`), REST endpoints |
| `conversations` | Session-scoped conversation & analytical context persistence |
| `health` | Database connectivity & active provider health probe |
