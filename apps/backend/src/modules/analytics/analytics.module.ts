import { Module } from '@nestjs/common';
import { SemanticLayerModule } from '../semantic-layer/semantic-layer.module';
import { AIModule } from '../ai/ai.module';
import { QueryEngineModule } from '../query-engine/query-engine.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ResultProcessorService } from './result-processor.service';

@Module({
  imports: [
    SemanticLayerModule,
    AIModule,
    QueryEngineModule,
    ConversationsModule,
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, ResultProcessorService],
  exports: [AnalyticsService, ResultProcessorService],
})
export class AnalyticsModule {}
