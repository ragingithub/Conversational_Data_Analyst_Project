import { Module } from '@nestjs/common';
import { DatasetRegistryService } from './dataset-registry';

@Module({
  providers: [DatasetRegistryService],
  exports: [DatasetRegistryService],
})
export class SemanticLayerModule {}
