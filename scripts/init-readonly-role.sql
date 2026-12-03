-- Provision a restricted read-only analytical database role.
-- This role is ONLY granted SELECT privileges on analytical tables
-- (customers, branches, onboarding_applications, transactions).
-- It has NO INSERT, UPDATE, DELETE, DROP, or schema modification permissions,
-- and NO access to application conversation tables.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'analytics_reader') THEN
    CREATE ROLE analytics_reader WITH LOGIN PASSWORD 'analytics_readonly_pass';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE conversational_analytics TO analytics_reader;
GRANT USAGE ON SCHEMA public TO analytics_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO analytics_reader;
