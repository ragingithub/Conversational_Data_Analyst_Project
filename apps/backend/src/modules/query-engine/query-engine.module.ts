import { Module } from '@nestjs/common';
import { SemanticLayerModule } from '../semantic-layer/semantic-layer.module';
import { QueryValidatorService } from './query-validator.service';
import { QueryCompilerService } from './query-compiler.service';
import { QueryExecutorService } from './query-executor.service';

@Module({
  imports: [SemanticLayerModule],
  providers: [QueryValidatorService, QueryCompilerService, QueryExecutorService],
  exports: [QueryValidatorService, QueryCompilerService, QueryExecutorService],
})
export class QueryEngineModule {}
