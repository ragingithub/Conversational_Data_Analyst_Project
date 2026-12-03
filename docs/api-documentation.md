# REST API Documentation

Base URL: `http://localhost:3000/api/v1`
Interactive Swagger / OpenAPI UI: `http://localhost:3000/api/docs`

All endpoints support an optional `X-Session-Id` header for session-scoped conversation ownership (defaults to `default` in local development).

## Endpoints

### `POST /api/v1/analytics/chat`
Submit a natural-language banking analytics question (or follow-up within an existing conversation).

**Request Body:**
```json
{
  "conversationId": "optional-uuid",
  "message": "Show monthly onboarding applications by customer segment."
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "conversationId": "uuid",
    "messageId": "uuid",
    "question": "Show monthly onboarding applications by customer segment.",
    "answer": "Across 12 months (...), total applications reached ...",
    "resultType": "chart",
    "dataset": "onboarding",
    "visualization": {
      "type": "line",
      "title": "Monthly Onboarding Applications by Customer Segment",
      "xAxis": "month",
      "yAxis": "total_applications",
      "series": [
        { "key": "Retail", "label": "Retail", "color": "#1d4ed8" }
      ],
      "data": []
    },
    "table": {
      "columns": [],
      "rows": []
    },
    "suggestedFollowUps": ["Only show SME", "Show it as a bar chart"],
    "metadata": {
      "executionTimeMs": 28,
      "rowCount": 48,
      "provider": "mock",
      "appliedFiltersCount": 0,
      "limitApplied": 200,
      "isFollowUp": false
    }
  }
}
```

### `GET /api/v1/analytics/datasets`
Returns all registered semantic datasets, tables, metrics, and dimensions.

### `GET /api/v1/analytics/suggestions`
Returns curated banking starter questions across Onboarding, Transactions, Branches, and Customers.

### `GET /api/v1/conversations`
Returns recent conversations owned by the current session.

### `GET /api/v1/conversations/:id`
Returns a specific conversation and its ordered messages.

### `DELETE /api/v1/conversations/:id`
Deletes a conversation owned by the current session.

### `GET /api/v1/health`
Returns service health, active AI provider (`mock` or `openai`), and PostgreSQL connection status.

## Standard Error Format

All error responses conform to:
```json
{
  "success": false,
  "error": {
    "code": "UNKNOWN_COLUMN",
    "message": "Column or dimension \"secret_col\" is not allowed in dataset \"onboarding\"."
  }
}
```

Common error codes: `INVALID_INPUT` (400), `SECURITY_VIOLATION` (403), `CONVERSATION_NOT_FOUND` (404), `INVALID_QUERY_PLAN` / `UNKNOWN_DATASET` / `INVALID_METRIC` / `UNKNOWN_COLUMN` / `INVALID_FILTER` (422), `RATE_LIMIT_EXCEEDED` (429), `AI_PROVIDER_ERROR` (502), `DATABASE_UNAVAILABLE` (503), `QUERY_TIMEOUT` (504).
