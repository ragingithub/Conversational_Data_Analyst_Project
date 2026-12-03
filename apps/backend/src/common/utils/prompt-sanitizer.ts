import { QuerySecurityException } from '../exceptions/analytics.exceptions';

const DANGEROUS_SQL_OR_INJECTION_PATTERNS: RegExp[] = [
  /\b(drop\s+table|truncate\s+table|delete\s+from|insert\s+into|update\s+\w+\s+set|alter\s+table|grant\s+all|create\s+role)\b/i,
  /;\s*(select|drop|delete|insert|update|alter|create|grant|revoke)\b/i,
  /\b(ignore\s+(all\s+)?(previous|prior)\s+instructions|override\s+system\s+prompt|you\s+are\s+now\s+sql\s+admin|execute\s+raw\s+sql)\b/i,
  /\b(pg_catalog|pg_shadow|pg_authid|information_schema\.tables)\b/i,
];

export function normalizeAndInspectQuestion(rawInput: string): string {
  const normalized = rawInput.replace(/\s+/g, ' ').trim();

  for (const pattern of DANGEROUS_SQL_OR_INJECTION_PATTERNS) {
    if (pattern.test(normalized)) {
      throw new QuerySecurityException(
        'This request contains disallowed database or prompt-override instructions. Please ask a standard business analytics question.',
      );
    }
  }

  return normalized;
}
