# AI & LLM Workflow

## Provider Abstraction

Both AI implementations conform to the same `IAIProvider` interface (`apps/backend/src/modules/ai/interfaces/ai-provider.interface.ts`):

- **`OpenAIQueryPlannerService`** (`AI_PROVIDER=openai`):
  - Uses the official `openai` Node.js SDK with Structured Outputs (`response_format: { type: 'json_schema', ... }`).
  - Separates trusted system prompts from untrusted user data using explicit `<conversation_history>`, `<previous_query_plan>`, and `<user_question>` delimiters.
  - Configurable `OPENAI_MODEL`, `OPENAI_TIMEOUT_MS`, and `OPENAI_MAX_RETRIES` with exponential backoff on transient failures (`429`, `5xx`, network timeouts).
  - Logs token consumption (`prompt_tokens`, `completion_tokens`, `total_tokens`) via Pino without logging PII or secrets.
- **`MockQueryPlannerService`** (`AI_PROVIDER=mock`):
  - Deterministic, zero-API-key planner supporting all 10 primary banking use cases, paraphrases, unsupported/ambiguous queries, and conversational follow-ups.
  - Returns the exact same structured `QueryPlanResult` JSON contract — **never hardcoded database rows**. Both providers share the identical validation, SQL compilation, PostgreSQL execution, and result-processing pipeline.

## Structured Query Plan Contract

Every AI response must match `QueryPlanResultSchema` (discriminated union on `status`):

- `status: "plan"` — executable analytical plan (`intent`, `dataset`, `metrics`, `dimensions`, `filters`, `sort`, `limit`, `visualization`).
- `status: "clarification"` — polite clarifying question + suggested prompts when intent is ambiguous.
- `status: "unsupported"` — controlled refusal explaining supported banking datasets when asked out-of-scope questions.

## Conversational Follow-up Context

Conversations persist both message history (`conversation_messages`) and structured analytical state (`conversations.last_query_plan`, `conversations.last_dataset`). When a user asks a follow-up such as:

1. *"Show monthly onboarding applications by customer segment."*
2. *"Only show SME."* → Reuses the previous query plan and applies `customer_segment = 'SME'`, re-validating and re-executing against PostgreSQL.
3. *"Show it as a bar chart."* → Preserves the active plan and filters while updating visualization type to `bar`.
