import { Injectable, Logger } from '@nestjs/common';
import type {
  AnalyticsChatData,
  AnalyticsChatRequest,
  DatasetSummary,
  SuggestedQuestion,
} from '@cda/shared';
import { DatasetRegistryService } from '../semantic-layer/dataset-registry';
import { QueryPlannerService } from '../ai/query-planner.service';
import { QueryValidatorService } from '../query-engine/query-validator.service';
import { QueryCompilerService } from '../query-engine/query-compiler.service';
import { QueryExecutorService } from '../query-engine/query-executor.service';
import { ConversationsService } from '../conversations/conversations.service';
import { ResultProcessorService } from './result-processor.service';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    private readonly datasetRegistry: DatasetRegistryService,
    private readonly queryPlanner: QueryPlannerService,
    private readonly queryValidator: QueryValidatorService,
    private readonly queryCompiler: QueryCompilerService,
    private readonly queryExecutor: QueryExecutorService,
    private readonly resultProcessor: ResultProcessorService,
    private readonly conversationsService: ConversationsService,
  ) {}

  async handleChat(
    request: AnalyticsChatRequest,
    sessionId = 'default',
  ): Promise<AnalyticsChatData> {
    const startedAt = Date.now();

    // 1. Retrieve or initialize conversation and prior analytical context
    const context = await this.conversationsService.getOrCreateConversationContext(
      request.conversationId,
      request.message,
      sessionId,
    );

    const isFollowUp = Boolean(context.lastQueryPlan);

    // 2. Persist the user message
    await this.conversationsService.addUserMessage(
      context.conversationId,
      request.message,
    );

    // 3. Plan analytical query via active AI provider (OpenAI or Mock)
    const { normalizedQuestion, planResult } = await this.queryPlanner.createQueryPlan({
      question: request.message,
      conversationHistory: context.history,
      previousQueryPlan: context.lastQueryPlan,
      previousDataset: context.lastDataset,
    });

    // 4. Handle clarification or unsupported requests gracefully without executing SQL
    if (planResult.status === 'clarification' || planResult.status === 'unsupported') {
      const responsePayload: AnalyticsChatData = {
        conversationId: context.conversationId,
        messageId: '',
        question: normalizedQuestion,
        answer: planResult.message,
        resultType: planResult.status,
        dataset: null,
        visualization: null,
        table: null,
        suggestedFollowUps:
          planResult.status === 'clarification'
            ? planResult.suggestedQuestions
            : this.datasetRegistry
                .getSuggestedQuestions()
                .slice(0, 3)
                .map((q) => q.question),
        metadata: {
          executionTimeMs: Date.now() - startedAt,
          rowCount: 0,
          provider: this.queryPlanner.activeProviderName,
          appliedFiltersCount: 0,
          limitApplied: 0,
          isFollowUp,
        },
      };

      const messageId = await this.conversationsService.addAssistantMessage({
        conversationId: context.conversationId,
        content: responsePayload.answer,
        queryPlan: null,
        responsePayload,
      });

      return { ...responsePayload, messageId };
    }

    // 5. Strictly validate the structured query plan against the semantic registry
    const validatedPlan = this.queryValidator.validate(planResult);

    // 6. Compile validated query plan into strictly parameterized SQL
    const compiledQuery = this.queryCompiler.compile(validatedPlan);

    // 7. Execute SQL using read-only PostgreSQL pool & timeout guardrails
    const executionResult = await this.queryExecutor.execute(compiledQuery);

    // 8. Process results and generate visualization configuration
    const processed = this.resultProcessor.process(
      validatedPlan,
      compiledQuery.columns,
      executionResult.rows,
    );

    // 9. Generate natural-language executive explanation grounded in returned data
    const answer = await this.queryPlanner.generateNarrative({
      question: normalizedQuestion,
      datasetName: validatedPlan.dataset.name,
      queryPlan: validatedPlan.rawPlan,
      rows: executionResult.rows,
      kpis: processed.kpis,
    });

    const responsePayload: AnalyticsChatData = {
      conversationId: context.conversationId,
      messageId: '',
      question: normalizedQuestion,
      answer,
      resultType: processed.resultType,
      dataset: validatedPlan.dataset.id,
      visualization: processed.visualization,
      table: processed.table,
      queryPlanSummary: {
        intent: validatedPlan.rawPlan.intent,
        dataset: validatedPlan.dataset.name,
        metrics: validatedPlan.metrics.map((m) => m.label),
        dimensions: validatedPlan.dimensions.map((d) => d.label),
        filters: validatedPlan.filters.map(
          (f) =>
            `${f.dimension.label} ${f.operator} ${Array.isArray(f.value) ? f.value.join(', ') : String(f.value)}`,
        ),
      },
      suggestedFollowUps: processed.suggestedFollowUps,
      metadata: {
        executionTimeMs: executionResult.executionTimeMs,
        rowCount: executionResult.rows.length,
        provider: this.queryPlanner.activeProviderName,
        appliedFiltersCount: validatedPlan.filters.length,
        limitApplied: validatedPlan.limit,
        isFollowUp,
      },
    };

    // 10. Persist assistant message and update conversation analytical context
    const messageId = await this.conversationsService.addAssistantMessage({
      conversationId: context.conversationId,
      content: answer,
      queryPlan: validatedPlan.rawPlan,
      responsePayload,
    });

    this.logger.log(
      {
        conversationId: context.conversationId,
        dataset: validatedPlan.dataset.id,
        resultType: processed.resultType,
        rowCount: executionResult.rows.length,
        executionTimeMs: executionResult.executionTimeMs,
        provider: this.queryPlanner.activeProviderName,
      },
      'Analytics chat request completed',
    );

    return {
      ...responsePayload,
      messageId,
    };
  }

  getDatasets(): DatasetSummary[] {
    return this.datasetRegistry.listDatasetSummaries();
  }

  getSuggestedQuestions(): SuggestedQuestion[] {
    return this.datasetRegistry.getSuggestedQuestions();
  }
}
