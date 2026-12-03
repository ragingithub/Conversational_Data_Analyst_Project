import { pgTable, serial, varchar, timestamp, index } from 'drizzle-orm/pg-core';

export const BRANCH_REGIONS = ['North', 'South', 'East', 'West', 'Central'] as const;
export type BranchRegion = (typeof BRANCH_REGIONS)[number];

export const branches = pgTable(
  'branches',
  {
    id: serial('id').primaryKey(),
    branchCode: varchar('branch_code', { length: 24 }).notNull().unique(),
    branchName: varchar('branch_name', { length: 140 }).notNull(),
    city: varchar('city', { length: 100 }).notNull(),
    region: varchar('region', { length: 40 }).notNull(),
    branchManager: varchar('branch_manager', { length: 140 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    regionIdx: index('idx_branches_region').on(table.region),
    cityIdx: index('idx_branches_city').on(table.city),
  }),
);
