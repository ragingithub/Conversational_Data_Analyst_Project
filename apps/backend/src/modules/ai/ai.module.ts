import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SemanticLayerModule } from '../semantic-layer/semantic-layer.module';
import { AI_PROVIDER_TOKEN, type IAIProvider } from './interfaces/ai-provider.interface';
import { MockQueryPlannerService } from './providers/mock.provider';
import { OpenAIQueryPlannerService } from './providers/openai.provider';
import { QueryPlannerService } from './query-planner.service';

@Module({
  imports: [SemanticLayerModule],
  providers: [
    MockQueryPlannerService,
    OpenAIQueryPlannerService,
    {
      provide: AI_PROVIDER_TOKEN,
      inject: [ConfigService, MockQueryPlannerService, OpenAIQueryPlannerService],
      useFactory: (
        configService: ConfigService,
        mockProvider: MockQueryPlannerService,
        openAIProvider: OpenAIQueryPlannerService,
      ): IAIProvider => {
        const mode = configService.get<string>('AI_PROVIDER') ?? 'mock';
        const logger = new Logger('AIModule');
        if (mode === 'openai') {
          logger.log('Initialized AI layer with OpenAIQueryPlannerService');
          return openAIProvider;
        }
        logger.log('Initialized AI layer with MockQueryPlannerService');
        return mockProvider;
      },
    },
    QueryPlannerService,
  ],
  exports: [QueryPlannerService, AI_PROVIDER_TOKEN],
})
export class AIModule {}
