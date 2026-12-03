import {
  pgTable,
  serial,
  varchar,
  integer,
  date,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { customers } from './customers.schema';
import { branches } from './branches.schema';

export const APPLICATION_STATUSES = [
  'Submitted',
  'Under Review',
  'Approved',
  'Rejected',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const onboardingApplications = pgTable(
  'onboarding_applications',
  {
    id: serial('id').primaryKey(),
    applicationReference: varchar('application_reference', { length: 40 }).notNull().unique(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    branchId: integer('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    applicationDate: date('application_date', { mode: 'string' }).notNull(),
    applicationStatus: varchar('application_status', { length: 32 }).notNull(),
    rejectionReason: varchar('rejection_reason', { length: 160 }),
    processingDays: integer('processing_days').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    customerIdIdx: index('idx_onboarding_customer_id').on(table.customerId),
    branchIdIdx: index('idx_onboarding_branch_id').on(table.branchId),
    applicationDateIdx: index('idx_onboarding_application_date').on(table.applicationDate),
    statusIdx: index('idx_onboarding_status').on(table.applicationStatus),
    dateStatusIdx: index('idx_onboarding_date_status').on(
      table.applicationDate,
      table.applicationStatus,
    ),
  }),
);
