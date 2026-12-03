import { z } from 'zod';
import type {
  AnalyticalQueryPlan,
  DatasetId,
} from '../schemas/query-plan.schema';
import type { TableData, VisualizationConfig } from '../types/visualization.types';

export const AnalyticsChatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter an analytical question.')
    .max(1000, 'Question must be 1000 characters or fewer.'),
});
export type AnalyticsChatRequest = z.infer<typeof AnalyticsChatRequestSchema>;

export type ResultType =
  | 'kpi'
  | 'chart'
  | 'table'
  | 'table_and_chart'
  | 'text'
  | 'empty'
  | 'clarification'
  | 'unsupported';

export interface AnalyticsResponseMetadata {
  executionTimeMs: number;
  rowCount: number;
  provider: 'openai' | 'mock';
  appliedFiltersCount: number;
  limitApplied: number;
  isFollowUp: boolean;
}

export interface AnalyticsChatData {
  conversationId: string;
  messageId: string;
  question: string;
  answer: string;
  resultType: ResultType;
  dataset: DatasetId | null;
  visualization: VisualizationConfig | null;
  table: TableData | null;
  queryPlanSummary?: {
    intent: string;
    dataset: string;
    metrics: string[];
    dimensions: string[];
    filters: string[];
  };
  suggestedFollowUps?: string[];
  metadata: AnalyticsResponseMetadata;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: string[];
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export type AnalyticsChatResponse = ApiSuccessResponse<AnalyticsChatData>;

export interface DatasetMetricInfo {
  name: string;
  label: string;
  description: string;
  format: string;
}

export interface DatasetDimensionInfo {
  name: string;
  label: string;
  description: string;
}

export interface DatasetSummary {
  id: DatasetId;
  name: string;
  description: string;
  tables: string[];
  metrics: DatasetMetricInfo[];
  dimensions: DatasetDimensionInfo[];
}

export interface SuggestedQuestion {
  id: string;
  question: string;
  category: 'Onboarding' | 'Transactions' | 'Branches' | 'Customers';
  dataset: DatasetId;
}

export interface ConversationSummary {
  id: string;
  title: string;
  lastDataset: DatasetId | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessageRecord {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  responsePayload: AnalyticsChatData | null;
  queryPlan: AnalyticalQueryPlan | null;
  createdAt: string;
}

export interface ConversationDetail {
  id: string;
  title: string;
  lastDataset: DatasetId | null;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessageRecord[];
}

export interface HealthStatusData {
  status: 'ok' | 'degraded';
  timestamp: string;
  aiProvider: 'openai' | 'mock';
  database: 'connected' | 'disconnected';
  version: string;
}
