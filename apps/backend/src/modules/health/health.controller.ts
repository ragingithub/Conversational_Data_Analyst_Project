import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessResponse, HealthStatusData } from '@cda/shared';
import { DatabaseService } from '../../database/database.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Check API and PostgreSQL health status' })
  @ApiResponse({ status: 200, description: 'Health check result.' })
  async check(): Promise<ApiSuccessResponse<HealthStatusData>> {
    const dbConnected = await this.databaseService.ping();
    const aiProvider =
      (this.configService.get<string>('AI_PROVIDER') as 'openai' | 'mock') ?? 'mock';

    return {
      success: true,
      data: {
        status: dbConnected ? 'ok' : 'degraded',
        timestamp: new Date().toISOString(),
        aiProvider,
        database: dbConnected ? 'connected' : 'disconnected',
        version: '1.0.0',
      },
    };
  }
}
