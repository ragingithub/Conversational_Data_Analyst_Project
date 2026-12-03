import { z } from 'zod';

export const DatasetIdSchema = z.enum([
  'onboarding',
  'transactions',
  'customers_branches',
]);
export type DatasetId = z.infer<typeof DatasetIdSchema>;

export const QueryIntentSchema = z.enum([
  'aggregation',
  'trend',
  'comparison',
  'ranking',
  'kpi',
  'detail',
]);
export type QueryIntent = z.infer<typeof QueryIntentSchema>;

export const AggregationFunctionSchema = z.enum([
  'count',
  'sum',
  'avg',
  'min',
  'max',
  'rate',
]);
export type AggregationFunction = z.infer<typeof AggregationFunctionSchema>;

export const FilterOperatorSchema = z.enum([
  'eq',
  'neq',
  'in',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  'relative_date',
]);
export type FilterOperator = z.infer<typeof FilterOperatorSchema>;

export const RelativeDatePresetSchema = z.enum([
  'this_month',
  'last_month',
  'last_30_days',
  'last_3_months',
  'last_6_months',
  'last_12_months',
  'this_year',
]);
export type RelativeDatePreset = z.infer<typeof RelativeDatePresetSchema>;

export const VisualizationTypeSchema = z.enum([
  'kpi',
  'bar',
  'line',
  'table',
  'table_and_bar',
  'text',
]);
export type VisualizationType = z.infer<typeof VisualizationTypeSchema>;

export const SortDirectionSchema = z.enum(['asc', 'desc']);
export type SortDirection = z.infer<typeof SortDirectionSchema>;

export const MetricSelectionSchema = z.object({
  name: z.string().min(1).max(64),
  aggregation: AggregationFunctionSchema.optional(),
  alias: z.string().min(1).max(64).optional(),
});
export type MetricSelection = z.infer<typeof MetricSelectionSchema>;

export const DimensionSelectionSchema = z.object({
  name: z.string().min(1).max(64),
  field: z.string().min(1).max(64).optional(),
  alias: z.string().min(1).max(64).optional(),
});
export type DimensionSelection = z.infer<typeof DimensionSelectionSchema>;

export const FilterValueSchema = z.union([
  z.string().max(128),
  z.number().finite(),
  z.array(z.union([z.string().max(128), z.number().finite()])).min(1).max(20),
]);
export type FilterValue = z.infer<typeof FilterValueSchema>;

export const QueryFilterSchema = z.object({
  field: z.string().min(1).max(64),
  operator: FilterOperatorSchema,
  value: FilterValueSchema,
});
export type QueryFilter = z.infer<typeof QueryFilterSchema>;

export const QuerySortSchema = z.object({
  field: z.string().min(1).max(64),
  direction: SortDirectionSchema,
});
export type QuerySort = z.infer<typeof QuerySortSchema>;

export const QueryVisualizationHintSchema = z.object({
  type: VisualizationTypeSchema,
  title: z.string().min(1).max(160).optional(),
  xAxis: z.string().min(1).max(64).optional(),
  yAxis: z.string().min(1).max(64).optional(),
  series: z.string().min(1).max(64).optional(),
});
export type QueryVisualizationHint = z.infer<typeof QueryVisualizationHintSchema>;

export const AnalyticalQueryPlanSchema = z.object({
  status: z.literal('plan').default('plan'),
  intent: QueryIntentSchema,
  dataset: DatasetIdSchema,
  metrics: z.array(MetricSelectionSchema).max(6),
  dimensions: z.array(DimensionSelectionSchema).max(4),
  filters: z.array(QueryFilterSchema).max(8).default([]),
  sort: z.array(QuerySortSchema).max(4).default([]),
  limit: z.number().int().min(1).max(500).default(100),
  visualization: QueryVisualizationHintSchema,
});
export type AnalyticalQueryPlan = z.infer<typeof AnalyticalQueryPlanSchema>;

export const ClarificationPlanSchema = z.object({
  status: z.literal('clarification'),
  message: z.string().min(1).max(500),
  suggestedQuestions: z.array(z.string().max(200)).max(5).optional(),
});
export type ClarificationPlan = z.infer<typeof ClarificationPlanSchema>;

export const UnsupportedPlanSchema = z.object({
  status: z.literal('unsupported'),
  message: z.string().min(1).max(500),
  supportedCapabilities: z.array(z.string().max(200)).max(6).optional(),
});
export type UnsupportedPlan = z.infer<typeof UnsupportedPlanSchema>;

export const QueryPlanResultSchema = z.discriminatedUnion('status', [
  AnalyticalQueryPlanSchema,
  ClarificationPlanSchema,
  UnsupportedPlanSchema,
]);
export type QueryPlanResult = z.infer<typeof QueryPlanResultSchema>;
