CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS "customers" (
  "id" serial PRIMARY KEY NOT NULL,
  "customer_code" varchar(32) NOT NULL UNIQUE,
  "customer_name" varchar(160) NOT NULL,
  "customer_segment" varchar(32) NOT NULL,
  "email" varchar(180) NOT NULL,
  "city" varchar(100) NOT NULL,
  "registration_date" date NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "branches" (
  "id" serial PRIMARY KEY NOT NULL,
  "branch_code" varchar(24) NOT NULL UNIQUE,
  "branch_name" varchar(140) NOT NULL,
  "city" varchar(100) NOT NULL,
  "region" varchar(40) NOT NULL,
  "branch_manager" varchar(140) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "onboarding_applications" (
  "id" serial PRIMARY KEY NOT NULL,
  "application_reference" varchar(40) NOT NULL UNIQUE,
  "customer_id" integer NOT NULL REFERENCES "customers"("id") ON DELETE RESTRICT,
  "branch_id" integer NOT NULL REFERENCES "branches"("id") ON DELETE RESTRICT,
  "application_date" date NOT NULL,
  "application_status" varchar(32) NOT NULL,
  "rejection_reason" varchar(160),
  "processing_days" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "transactions" (
  "id" serial PRIMARY KEY NOT NULL,
  "transaction_reference" varchar(48) NOT NULL UNIQUE,
  "customer_id" integer NOT NULL REFERENCES "customers"("id") ON DELETE RESTRICT,
  "branch_id" integer NOT NULL REFERENCES "branches"("id") ON DELETE RESTRICT,
  "transaction_date" date NOT NULL,
  "transaction_type" varchar(32) NOT NULL,
  "transaction_amount" numeric(14, 2) NOT NULL,
  "transaction_status" varchar(24) NOT NULL,
  "currency" varchar(3) DEFAULT 'USD' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "conversations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "session_id" varchar(120) DEFAULT 'default' NOT NULL,
  "title" varchar(200) NOT NULL,
  "last_dataset" varchar(48),
  "last_query_plan" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "conversation_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "role" varchar(16) NOT NULL,
  "content" text NOT NULL,
  "query_plan" jsonb,
  "response_payload" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- Analytical Indexes
CREATE INDEX IF NOT EXISTS "idx_customers_segment" ON "customers" ("customer_segment");
CREATE INDEX IF NOT EXISTS "idx_customers_city" ON "customers" ("city");
CREATE INDEX IF NOT EXISTS "idx_customers_registration_date" ON "customers" ("registration_date");

CREATE INDEX IF NOT EXISTS "idx_branches_region" ON "branches" ("region");
CREATE INDEX IF NOT EXISTS "idx_branches_city" ON "branches" ("city");

CREATE INDEX IF NOT EXISTS "idx_onboarding_customer_id" ON "onboarding_applications" ("customer_id");
CREATE INDEX IF NOT EXISTS "idx_onboarding_branch_id" ON "onboarding_applications" ("branch_id");
CREATE INDEX IF NOT EXISTS "idx_onboarding_application_date" ON "onboarding_applications" ("application_date");
CREATE INDEX IF NOT EXISTS "idx_onboarding_status" ON "onboarding_applications" ("application_status");
CREATE INDEX IF NOT EXISTS "idx_onboarding_date_status" ON "onboarding_applications" ("application_date", "application_status");

CREATE INDEX IF NOT EXISTS "idx_transactions_customer_id" ON "transactions" ("customer_id");
CREATE INDEX IF NOT EXISTS "idx_transactions_branch_id" ON "transactions" ("branch_id");
CREATE INDEX IF NOT EXISTS "idx_transactions_date" ON "transactions" ("transaction_date");
CREATE INDEX IF NOT EXISTS "idx_transactions_status" ON "transactions" ("transaction_status");
CREATE INDEX IF NOT EXISTS "idx_transactions_type" ON "transactions" ("transaction_type");
CREATE INDEX IF NOT EXISTS "idx_transactions_date_status" ON "transactions" ("transaction_date", "transaction_status");

CREATE INDEX IF NOT EXISTS "idx_conversations_session_updated" ON "conversations" ("session_id", "updated_at");
CREATE INDEX IF NOT EXISTS "idx_conversation_messages_conv_created" ON "conversation_messages" ("conversation_id", "created_at");

-- Grant SELECT ONLY on analytical tables to analytics_reader if role exists
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'analytics_reader') THEN
    REVOKE ALL ON TABLE "conversations", "conversation_messages" FROM analytics_reader;
    GRANT SELECT ON TABLE "customers", "branches", "onboarding_applications", "transactions" TO analytics_reader;
  END IF;
END
$$;
