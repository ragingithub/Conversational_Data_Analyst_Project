import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type {
  ApiSuccessResponse,
  ConversationDetail,
  ConversationSummary,
} from '@cda/shared';
import { ConversationsService } from './conversations.service';

@ApiTags('Conversations')
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({ summary: 'List conversation history for the current session' })
  @ApiResponse({ status: 200, description: 'Conversation list retrieved.' })
  async list(
    @Headers('x-session-id') sessionId?: string,
  ): Promise<ApiSuccessResponse<ConversationSummary[]>> {
    const data = await this.conversationsService.listConversations(
      this.resolveSessionId(sessionId),
    );
    return { success: true, data };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single conversation and its messages' })
  @ApiResponse({ status: 200, description: 'Conversation retrieved.' })
  @ApiResponse({ status: 404, description: 'Conversation not found.' })
  async getById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('x-session-id') sessionId?: string,
  ): Promise<ApiSuccessResponse<ConversationDetail>> {
    const data = await this.conversationsService.getConversationById(
      id,
      this.resolveSessionId(sessionId),
    );
    return { success: true, data };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a conversation owned by the current session' })
  @ApiResponse({ status: 200, description: 'Conversation deleted.' })
  @ApiResponse({ status: 404, description: 'Conversation not found.' })
  async delete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('x-session-id') sessionId?: string,
  ): Promise<ApiSuccessResponse<{ deleted: boolean; id: string }>> {
    await this.conversationsService.deleteConversation(
      id,
      this.resolveSessionId(sessionId),
    );
    return { success: true, data: { deleted: true, id } };
  }

  private resolveSessionId(raw?: string): string {
    const cleaned = raw?.trim();
    if (!cleaned || cleaned.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) {
      return 'default';
    }
    return cleaned;
  }
}
