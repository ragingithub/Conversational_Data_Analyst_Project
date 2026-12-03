import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:password@localhost:5432/conversational_analytics'),
  READONLY_DATABASE_URL: z.string().optional(),
  AI_PROVIDER: z.enum(['mock', 'openai']).default('mock'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
  OPENAI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  QUERY_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(10000),
  MAX_QUERY_ROWS: z.coerce.number().int().min(1).max(1000).default(500),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10000).default(60),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(3600000).default(60000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

export type AppEnvConfig = z.infer<typeof EnvSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnvConfig {
  const parsed = EnvSchema.safeParse(config);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}
