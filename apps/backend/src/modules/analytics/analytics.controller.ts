import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UsePipes,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AnalyticsChatRequestSchema,
  type AnalyticsChatData,
  type ApiSuccessResponse,
  type DatasetSummary,
  type SuggestedQuestion,
} from '@cda/shared';
import { AnalyticsService } from './analytics.service';
import {
  AnalyticsChatRequestDto,
  ZodValidationPipe,
} from './dto/analytics-chat.dto';

@ApiTags('Analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Ask a natural-language banking analytics question',
    description:
      'Translates a natural-language question into a validated query plan, compiles parameterized SQL, executes against PostgreSQL in read-only mode, and returns narrative, table, and chart configurations.',
  })
  @ApiBody({ type: AnalyticsChatRequestDto })
  @ApiResponse({ status: 200, description: 'Analytical response generated.' })
  @ApiResponse({ status: 400, description: 'Invalid input request.' })
  @ApiResponse({ status: 422, description: 'Invalid or unsupported query plan.' })
  @UsePipes(new ZodValidationPipe(AnalyticsChatRequestSchema))
  async chat(
    @Body() body: AnalyticsChatRequestDto,
    @Headers('x-session-id') sessionId?: string,
  ): Promise<ApiSuccessResponse<AnalyticsChatData>> {
    const resolvedSession = this.resolveSessionId(sessionId);
    const data = await this.analyticsService.handleChat(body, resolvedSession);
    return {
      success: true,
      data,
    };
  }

  @Get('datasets')
  @ApiOperation({ summary: 'List registered semantic datasets, metrics, and dimensions' })
  @ApiResponse({ status: 200, description: 'Dataset catalog retrieved.' })
  getDatasets(): ApiSuccessResponse<DatasetSummary[]> {
    return {
      success: true,
      data: this.analyticsService.getDatasets(),
    };
  }

  @Get('suggestions')
  @ApiOperation({ summary: 'List suggested analytical questions for banking users' })
  @ApiResponse({ status: 200, description: 'Suggested questions retrieved.' })
  getSuggestions(): ApiSuccessResponse<SuggestedQuestion[]> {
    return {
      success: true,
      data: this.analyticsService.getSuggestedQuestions(),
    };
  }

  private resolveSessionId(raw?: string): string {
    const cleaned = raw?.trim();
    if (!cleaned || cleaned.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) {
      return 'default';
    }
    return cleaned;
  }
}
