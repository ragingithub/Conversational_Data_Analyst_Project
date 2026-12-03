/**
 * JSON Schema passed to OpenAI Structured Outputs (response_format: json_schema).
 * Returned JSON is additionally validated by Zod (`QueryPlanResultSchema`) before use.
 */
export const OPENAI_QUERY_PLAN_JSON_SCHEMA = {
  name: 'analytical_query_plan_response',
  strict: false,
  schema: {
    type: 'object',
    properties: {
      status: {
        type: 'string',
        enum: ['plan', 'clarification', 'unsupported'],
      },
      message: {
        type: 'string',
        description: 'Required when status is clarification or unsupported.',
      },
      suggestedQuestions: {
        type: 'array',
        items: { type: 'string' },
      },
      supportedCapabilities: {
        type: 'array',
        items: { type: 'string' },
      },
      intent: {
        type: 'string',
        enum: ['aggregation', 'trend', 'comparison', 'ranking', 'kpi', 'detail'],
      },
      dataset: {
        type: 'string',
        enum: ['onboarding', 'transactions', 'customers_branches'],
      },
      metrics: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            aggregation: {
              type: 'string',
              enum: ['count', 'sum', 'avg', 'min', 'max', 'rate'],
            },
            alias: { type: 'string' },
          },
          required: ['name'],
        },
      },
      dimensions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            field: { type: 'string' },
            alias: { type: 'string' },
          },
          required: ['name'],
        },
      },
      filters: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string' },
            operator: {
              type: 'string',
              enum: [
                'eq',
                'neq',
                'in',
                'gt',
                'gte',
                'lt',
                'lte',
                'between',
                'relative_date',
              ],
            },
            value: {
              anyOf: [
                { type: 'string' },
                { type: 'number' },
                {
                  type: 'array',
                  items: { anyOf: [{ type: 'string' }, { type: 'number' }] },
                },
              ],
            },
          },
          required: ['field', 'operator', 'value'],
        },
      },
      sort: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string' },
            direction: { type: 'string', enum: ['asc', 'desc'] },
          },
          required: ['field', 'direction'],
        },
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 500,
      },
      visualization: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['kpi', 'bar', 'line', 'table', 'table_and_bar', 'text'],
          },
          title: { type: 'string' },
          xAxis: { type: 'string' },
          yAxis: { type: 'string' },
          series: { type: 'string' },
        },
        required: ['type'],
      },
    },
    required: ['status'],
    additionalProperties: false,
  },
} as const;
