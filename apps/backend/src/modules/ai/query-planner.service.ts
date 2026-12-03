import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  QueryPlanResultSchema,
  type AnalyticalQueryPlan,
  type DatasetId,
  type QueryPlanResult,
} from '@cda/shared';
import { normalizeAndInspectQuestion } from '../../../common/utils/prompt-sanitizer';
import { AIProviderException } from '../../../common/exceptions/analytics.exceptions';
import { DatasetRegistryService } from '../../semantic-layer/dataset-registry';
import {
  AI_PROVIDER_TOKEN,
  type ConversationContextTurn,
  type IAIProvider,
  type NarrativeGenerationInput,
} from './interfaces/ai-provider.interface';

@Injectable()
export class QueryPlannerService {
  private readonly logger = new Logger(QueryPlannerService.name);

  constructor(
    @Inject(AI_PROVIDER_TOKEN) private readonly aiProvider: IAIProvider,
    private readonly datasetRegistry: DatasetRegistryService,
  ) {}

  get activeProviderName(): 'openai' | 'mock' {
    return this.aiProvider.providerName;
  }

  async createQueryPlan(params: {
    question: string;
    conversationHistory: ConversationContextTurn[];
    previousQueryPlan?: AnalyticalQueryPlan | null;
    previousDataset?: DatasetId | null;
  }): Promise<{ normalizedQuestion: string; planResult: QueryPlanResult }> {
    const normalizedQuestion = normalizeAndInspectQuestion(params.question);
    const semanticCatalog = this.datasetRegistry.buildSemanticCatalogForPrompt();

    const rawResult = await this.aiProvider.planQuery({
      question: normalizedQuestion,
      semanticCatalog,
      conversationHistory: params.conversationHistory,
      previousQueryPlan: params.previousQueryPlan,
      previousDataset: params.previousDataset,
    });

    const parsed = QueryPlanResultSchema.safeParse(rawResult);
    if (!parsed.success) {
      this.logger.error(
        { issues: parsed.error.issues, provider: this.aiProvider.providerName },
        'AI provider returned malformed query plan failing Zod contract',
      );
      throw new AIProviderException(
        'The AI planner produced an invalid analytical plan structure. Please rephrase your question.',
      );
    }

    return {
      normalizedQuestion,
      planResult: parsed.data,
    };
  }

  async generateNarrative(input: NarrativeGenerationInput): Promise<string> {
    return this.aiProvider.generateNarrative(input);
  }
}
