import {
  pgTable,
  serial,
  varchar,
  date,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';

export const CUSTOMER_SEGMENTS = ['Retail', 'SME', 'Corporate', 'Enterprise'] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    customerCode: varchar('customer_code', { length: 32 }).notNull().unique(),
    customerName: varchar('customer_name', { length: 160 }).notNull(),
    customerSegment: varchar('customer_segment', { length: 32 }).notNull(),
    email: varchar('email', { length: 180 }).notNull(),
    city: varchar('city', { length: 100 }).notNull(),
    registrationDate: date('registration_date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    segmentIdx: index('idx_customers_segment').on(table.customerSegment),
    cityIdx: index('idx_customers_city').on(table.city),
    registrationDateIdx: index('idx_customers_registration_date').on(table.registrationDate),
  }),
);
