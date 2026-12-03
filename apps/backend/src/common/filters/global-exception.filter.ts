import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import type { ApiErrorResponse } from '@cda/shared';
import { AnalyticsDomainException } from '../exceptions/analytics.exceptions';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ApiErrorResponse = {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while processing your request.',
      },
    };

    if (exception instanceof AnalyticsDomainException) {
      status = exception.getStatus();
      body = {
        success: false,
        error: {
          code: exception.code,
          message: exception.message,
          ...(exception.details && exception.details.length > 0
            ? { details: exception.details }
            : {}),
        },
      };
    } else if (exception instanceof ThrottlerException) {
      status = HttpStatus.TOO_MANY_REQUESTS;
      body = {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please wait a moment before asking another question.',
        },
      };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : typeof res === 'object' && res !== null && 'message' in res
            ? Array.isArray((res as { message: unknown }).message)
              ? (res as { message: string[] }).message.join('; ')
              : String((res as { message: unknown }).message)
            : 'Request could not be processed.';
      body = {
        success: false,
        error: {
          code: status === HttpStatus.BAD_REQUEST ? 'INVALID_INPUT' : 'HTTP_ERROR',
          message,
        },
      };
    } else {
      // Log internally without exposing raw SQL, stack traces, or credentials to clients
      this.logger.error(
        {
          err: exception instanceof Error ? exception.message : 'Unknown error',
        },
        'Unhandled exception caught by GlobalExceptionFilter',
      );
    }

    response.status(status).json(body);
  }
}
