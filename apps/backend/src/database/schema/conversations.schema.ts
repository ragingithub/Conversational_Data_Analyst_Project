import {
  pgTable,
  uuid,
  varchar,
  text,
  jsonb,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import type { AnalyticalQueryPlan, AnalyticsChatData } from '@cda/shared';

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: varchar('session_id', { length: 120 }).default('default').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    lastDataset: varchar('last_dataset', { length: 48 }),
    lastQueryPlan: jsonb('last_query_plan').$type<AnalyticalQueryPlan | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sessionUpdatedIdx: index('idx_conversations_session_updated').on(
      table.sessionId,
      table.updatedAt,
    ),
  }),
);

export const conversationMessages = pgTable(
  'conversation_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    role: varchar('role', { length: 16 }).notNull(),
    content: text('content').notNull(),
    queryPlan: jsonb('query_plan').$type<AnalyticalQueryPlan | null>(),
    responsePayload: jsonb('response_payload').$type<AnalyticsChatData | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    conversationCreatedIdx: index('idx_conversation_messages_conv_created').on(
      table.conversationId,
      table.createdAt,
    ),
  }),
);
