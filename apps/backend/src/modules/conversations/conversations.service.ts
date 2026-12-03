import { Injectable } from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type {
  AnalyticalQueryPlan,
  AnalyticsChatData,
  ConversationDetail,
  ConversationSummary,
  DatasetId,
} from '@cda/shared';
import { DatabaseService } from '../../database/database.service';
import {
  conversationMessages,
  conversations,
} from '../../database/schema';
import { ConversationNotFoundException } from '../../common/exceptions/analytics.exceptions';
import type { ConversationContextTurn } from '../ai/interfaces/ai-provider.interface';

export interface ConversationContext {
  conversationId: string;
  history: ConversationContextTurn[];
  lastQueryPlan: AnalyticalQueryPlan | null;
  lastDataset: DatasetId | null;
}

@Injectable()
export class ConversationsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async listConversations(sessionId = 'default'): Promise<ConversationSummary[]> {
    const rows = await this.databaseService.db
      .select({
        id: conversations.id,
        title: conversations.title,
        lastDataset: conversations.lastDataset,
        createdAt: conversations.createdAt,
        updatedAt: conversations.updatedAt,
        messageCount: sql<number>`(
          SELECT COUNT(*)::int
          FROM conversation_messages cm
          WHERE cm.conversation_id = ${conversations.id}
        )`,
      })
      .from(conversations)
      .where(eq(conversations.sessionId, sessionId))
      .orderBy(desc(conversations.updatedAt))
      .limit(50);

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      lastDataset: (row.lastDataset as DatasetId | null) ?? null,
      messageCount: Number(row.messageCount ?? 0),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async getConversationById(
    id: string,
    sessionId = 'default',
  ): Promise<ConversationDetail> {
    const [conv] = await this.databaseService.db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.sessionId, sessionId)))
      .limit(1);

    if (!conv) {
      throw new ConversationNotFoundException();
    }

    const messages = await this.databaseService.db
      .select()
      .from(conversationMessages)
      .where(eq(conversationMessages.conversationId, id))
      .orderBy(asc(conversationMessages.createdAt));

    return {
      id: conv.id,
      title: conv.title,
      lastDataset: (conv.lastDataset as DatasetId | null) ?? null,
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString(),
      messages: messages.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        queryPlan: m.queryPlan ?? null,
        responsePayload: m.responsePayload ?? null,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async getOrCreateConversationContext(
    conversationId: string | undefined,
    initialQuestion: string,
    sessionId = 'default',
  ): Promise<ConversationContext> {
    if (conversationId) {
      const [existing] = await this.databaseService.db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.id, conversationId),
            eq(conversations.sessionId, sessionId),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new ConversationNotFoundException();
      }

      const recentMessages = await this.databaseService.db
        .select({
          role: conversationMessages.role,
          content: conversationMessages.content,
        })
        .from(conversationMessages)
        .where(eq(conversationMessages.conversationId, existing.id))
        .orderBy(desc(conversationMessages.createdAt))
        .limit(8);

      return {
        conversationId: existing.id,
        history: recentMessages.reverse().map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
        lastQueryPlan: existing.lastQueryPlan ?? null,
        lastDataset: (existing.lastDataset as DatasetId | null) ?? null,
      };
    }

    const title = this.buildConversationTitle(initialQuestion);
    const [created] = await this.databaseService.db
      .insert(conversations)
      .values({
        sessionId,
        title,
      })
      .returning({ id: conversations.id });

    return {
      conversationId: created.id,
      history: [],
      lastQueryPlan: null,
      lastDataset: null,
    };
  }

  async addUserMessage(conversationId: string, content: string): Promise<string> {
    const [msg] = await this.databaseService.db
      .insert(conversationMessages)
      .values({
        conversationId,
        role: 'user',
        content,
      })
      .returning({ id: conversationMessages.id });

    await this.databaseService.db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));

    return msg.id;
  }

  async addAssistantMessage(params: {
    conversationId: string;
    content: string;
    queryPlan?: AnalyticalQueryPlan | null;
    responsePayload: AnalyticsChatData;
  }): Promise<string> {
    const [msg] = await this.databaseService.db
      .insert(conversationMessages)
      .values({
        conversationId: params.conversationId,
        role: 'assistant',
        content: params.content,
        queryPlan: params.queryPlan ?? null,
        responsePayload: params.responsePayload,
      })
      .returning({ id: conversationMessages.id });

    const updatedPayload: AnalyticsChatData = {
      ...params.responsePayload,
      messageId: msg.id,
    };

    await this.databaseService.db
      .update(conversationMessages)
      .set({ responsePayload: updatedPayload })
      .where(eq(conversationMessages.id, msg.id));

    await this.databaseService.db
      .update(conversations)
      .set({
        updatedAt: new Date(),
        ...(params.queryPlan
          ? {
              lastDataset: params.queryPlan.dataset,
              lastQueryPlan: params.queryPlan,
            }
          : {}),
      })
      .where(eq(conversations.id, params.conversationId));

    return msg.id;
  }

  async deleteConversation(id: string, sessionId = 'default'): Promise<void> {
    const deleted = await this.databaseService.db
      .delete(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.sessionId, sessionId)))
      .returning({ id: conversations.id });

    if (deleted.length === 0) {
      throw new ConversationNotFoundException();
    }
  }

  private buildConversationTitle(question: string): string {
    const clean = question.replace(/\s+/g, ' ').trim();
    return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
  }
}
