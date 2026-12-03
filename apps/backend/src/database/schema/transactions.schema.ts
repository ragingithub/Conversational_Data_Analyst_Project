import {
  pgTable,
  serial,
  varchar,
  integer,
  date,
  numeric,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { customers } from './customers.schema';
import { branches } from './branches.schema';

export const TRANSACTION_TYPES = ['Deposit', 'Withdrawal', 'Transfer', 'Payment'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = ['Success', 'Failed', 'Pending'] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    transactionReference: varchar('transaction_reference', { length: 48 }).notNull().unique(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    branchId: integer('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    transactionDate: date('transaction_date', { mode: 'string' }).notNull(),
    transactionType: varchar('transaction_type', { length: 32 }).notNull(),
    // Monetary column stored strictly as PostgreSQL NUMERIC(14,2), never floating point
    transactionAmount: numeric('transaction_amount', { precision: 14, scale: 2 }).notNull(),
    transactionStatus: varchar('transaction_status', { length: 24 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    customerIdIdx: index('idx_transactions_customer_id').on(table.customerId),
    branchIdIdx: index('idx_transactions_branch_id').on(table.branchId),
    transactionDateIdx: index('idx_transactions_date').on(table.transactionDate),
    statusIdx: index('idx_transactions_status').on(table.transactionStatus),
    typeIdx: index('idx_transactions_type').on(table.transactionType),
    dateStatusIdx: index('idx_transactions_date_status').on(
      table.transactionDate,
      table.transactionStatus,
    ),
  }),
);
