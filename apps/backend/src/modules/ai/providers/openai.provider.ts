import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { QueryPlanResultSchema, type QueryPlanResult } from '@cda/shared';
import { AIProviderException } from '../../../common/exceptions/analytics.exceptions';
import type {
  IAIProvider,
  NarrativeGenerationInput,
  QueryPlanningInput,
} from '../interfaces/ai-provider.interface';
import {
  buildNarrativeSystemPrompt,
  buildNarrativeUserPrompt,
  buildQueryPlannerSystemPrompt,
  buildQueryPlannerUserPrompt,
} from '../prompts/query-planner.prompt';
import { OPENAI_QUERY_PLAN_JSON_SCHEMA } from '../schemas/openai-query-plan.schema';

@Injectable()
export class OpenAIQueryPlannerService implements IAIProvider {
  public readonly providerName = 'openai' as const;
  private readonly logger = new Logger(OpenAIQueryPlannerService.name);
  private readonly client: OpenAI | null;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY') ?? '';
    this.model = this.configService.get<string>('OPENAI_MODEL') || 'gpt-4o-mini';
    this.timeoutMs = this.configService.get<number>('OPENAI_TIMEOUT_MS') ?? 20000;
    this.maxRetries = this.configService.get<number>('OPENAI_MAX_RETRIES') ?? 2;

    this.client = apiKey.trim().length > 0
      ? new OpenAI({
          apiKey,
          timeout: this.timeoutMs,
          maxRetries: 0, // Managed explicitly with structured logging below
        })
      : null;
  }

  async planQuery(input: QueryPlanningInput): Promise<QueryPlanResult> {
    if (!this.client) {
      throw new AIProviderException(
        'OpenAI provider is enabled, but OPENAI_API_KEY is not configured. Switch AI_PROVIDER=mock or provide a valid API key.',
      );
    }

    const systemPrompt = buildQueryPlannerSystemPrompt(input.semanticCatalog);
    const userPrompt = buildQueryPlannerUserPrompt(input);

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const completion = await this.client.chat.completions.create({
          model: this.model,
          temperature: 0,
          response_format: {
            type: 'json_schema',
            json_schema: OPENAI_QUERY_PLAN_JSON_SCHEMA,
          },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        });

        if (completion.usage) {
          this.logger.log(
            {
              model: this.model,
              promptTokens: completion.usage.prompt_tokens,
              completionTokens: completion.usage.completion_tokens,
              totalTokens: completion.usage.total_tokens,
              attempt: attempt + 1,
            },
            'OpenAI query planner token usage',
          );
        }

        const content = completion.choices[0]?.message?.content;
        if (!content) {
          throw new Error('OpenAI returned an empty completion payload.');
        }

        const parsedJson = JSON.parse(content) as unknown;
        const validated = QueryPlanResultSchema.safeParse(parsedJson);
        if (!validated.success) {
          this.logger.warn(
            { issues: validated.error.issues, attempt: attempt + 1 },
            'OpenAI returned schema-invalid query plan',
          );
          lastError = validated.error;
          continue;
        }

        return validated.data;
      } catch (err) {
        lastError = err;
        const isTransient = this.isTransientError(err);
        this.logger.warn(
          {
            attempt: attempt + 1,
            maxRetries: this.maxRetries,
            isTransient,
            err: err instanceof Error ? err.message : 'Unknown OpenAI error',
          },
          'OpenAI query planner request failed',
        );

        if (!isTransient || attempt === this.maxRetries) {
          break;
        }
        await this.delay(300 * Math.pow(2, attempt));
      }
    }

    this.logger.error(
      { err: lastError instanceof Error ? lastError.message : 'Unknown error' },
      'OpenAI query planner exhausted retries',
    );
    throw new AIProviderException(
      'Unable to generate an analytical plan from the AI provider right now. Please retry or verify your OpenAI configuration.',
    );
  }

  async generateNarrative(input: NarrativeGenerationInput): Promise<string> {
    if (!this.client) {
      return this.buildFallbackNarrative(input);
    }

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        temperature: 0.2,
        max_tokens: 220,
        messages: [
          { role: 'system', content: buildNarrativeSystemPrompt() },
          { role: 'user', content: buildNarrativeUserPrompt(input) },
        ],
      });

      if (completion.usage) {
        this.logger.log(
          {
            model: this.model,
            promptTokens: completion.usage.prompt_tokens,
            completionTokens: completion.usage.completion_tokens,
            totalTokens: completion.usage.total_tokens,
          },
          'OpenAI narrative generator token usage',
        );
      }

      const text = completion.choices[0]?.message?.content?.trim();
      return text && text.length > 0 ? text : this.buildFallbackNarrative(input);
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : 'Unknown error' },
        'OpenAI narrative generation failed; using deterministic summary fallback',
      );
      return this.buildFallbackNarrative(input);
    }
  }

  private isTransientError(err: unknown): boolean {
    if (err && typeof err === 'object' && 'status' in err) {
      const status = Number((err as { status: unknown }).status);
      return status === 429 || status >= 500;
    }
    if (err instanceof Error) {
      return /timeout|econnreset|network|fetch failed/i.test(err.message);
    }
    return false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private buildFallbackNarrative(input: NarrativeGenerationInput): string {
    if (input.rows.length === 0) {
      return `No matching records were found in ${input.datasetName} for your question.`;
    }
    if (input.kpis && input.kpis.length > 0) {
      const summary = input.kpis.map((k) => `${k.label}: ${k.formattedValue}`).join(', ');
      return `Based on ${input.datasetName}, here are the key figures — ${summary}.`;
    }
    return `Retrieved ${input.rows.length} analytical record${input.rows.length === 1 ? '' : 's'} from ${input.datasetName}.`;
  }
}
