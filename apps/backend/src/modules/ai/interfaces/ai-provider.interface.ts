import type {
  AnalyticalQueryPlan,
  DatasetId,
  KpiCardItem,
  QueryPlanResult,
} from '@cda/shared';

export const AI_PROVIDER_TOKEN = Symbol('AI_PROVIDER_TOKEN');

export interface ConversationContextTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface QueryPlanningInput {
  question: string;
  semanticCatalog: string;
  conversationHistory: ConversationContextTurn[];
  previousQueryPlan?: AnalyticalQueryPlan | null;
  previousDataset?: DatasetId | null;
}

export interface NarrativeGenerationInput {
  question: string;
  datasetName: string;
  queryPlan: AnalyticalQueryPlan;
  rows: Record<string, string | number | null>[];
  kpis?: KpiCardItem[];
}

export interface IAIProvider {
  readonly providerName: 'openai' | 'mock';
  planQuery(input: QueryPlanningInput): Promise<QueryPlanResult>;
  generateNarrative(input: NarrativeGenerationInput): Promise<string>;
}
