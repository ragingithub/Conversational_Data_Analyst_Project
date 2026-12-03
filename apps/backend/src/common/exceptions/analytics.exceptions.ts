import { HttpException, HttpStatus } from '@nestjs/common';

export type AnalyticsErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_QUERY_PLAN'
  | 'UNKNOWN_DATASET'
  | 'INVALID_METRIC'
  | 'UNKNOWN_COLUMN'
  | 'INVALID_FILTER'
  | 'QUERY_COMPLEXITY_EXCEEDED'
  | 'SECURITY_VIOLATION'
  | 'AI_PROVIDER_ERROR'
  | 'DATABASE_UNAVAILABLE'
  | 'QUERY_TIMEOUT'
  | 'CONVERSATION_NOT_FOUND'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR';

export class AnalyticsDomainException extends HttpException {
  public readonly code: AnalyticsErrorCode;
  public readonly details?: string[];

  constructor(
    code: AnalyticsErrorCode,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    details?: string[],
  ) {
    super({ code, message, details }, status);
    this.code = code;
    this.details = details;
  }
}

export class InvalidQueryPlanException extends AnalyticsDomainException {
  constructor(
    message: string,
    code: AnalyticsErrorCode = 'INVALID_QUERY_PLAN',
    details?: string[],
  ) {
    super(code, message, HttpStatus.UNPROCESSABLE_ENTITY, details);
  }
}

export class QuerySecurityException extends AnalyticsDomainException {
  constructor(message = 'The requested operation is not permitted by analytical security controls.') {
    super('SECURITY_VIOLATION', message, HttpStatus.FORBIDDEN);
  }
}

export class QueryTimeoutException extends AnalyticsDomainException {
  constructor(message = 'The analytical query exceeded the allowed execution time. Try narrowing your filters.') {
    super('QUERY_TIMEOUT', message, HttpStatus.GATEWAY_TIMEOUT);
  }
}

export class DatabaseUnavailableException extends AnalyticsDomainException {
  constructor(message = 'The analytics database is currently unavailable. Please try again shortly.') {
    super('DATABASE_UNAVAILABLE', message, HttpStatus.SERVICE_UNAVAILABLE);
  }
}

export class AIProviderException extends AnalyticsDomainException {
  constructor(message = 'The AI analytics planner could not process your request right now. Please try again.') {
    super('AI_PROVIDER_ERROR', message, HttpStatus.BAD_GATEWAY);
  }
}

export class ConversationNotFoundException extends AnalyticsDomainException {
  constructor() {
    super('CONVERSATION_NOT_FOUND', 'The requested conversation could not be found.', HttpStatus.NOT_FOUND);
  }
}
