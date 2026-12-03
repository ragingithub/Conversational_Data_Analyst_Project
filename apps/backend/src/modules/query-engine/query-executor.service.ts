import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../../database/database.service';
import {
  DatabaseUnavailableException,
  QueryTimeoutException,
} from '../../../common/exceptions/analytics.exceptions';
import type { CompiledColumnMeta, CompiledQuery } from './query-compiler.service';

export interface QueryExecutionResult {
  rows: Record<string, string | number | null>[];
  executionTimeMs: number;
}

@Injectable()
export class QueryExecutorService {
  private readonly logger = new Logger(QueryExecutorService.name);
  private readonly queryTimeoutMs: number;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
  ) {
    this.queryTimeoutMs = this.configService.get<number>('QUERY_TIMEOUT_MS') ?? 10000;
  }

  async execute(compiled: CompiledQuery): Promise<QueryExecutionResult> {
    const startedAt = Date.now();
    let client;

    try {
      client = await this.databaseService.readOnlyPool.connect();
    } catch (err) {
      this.logger.error(
        { err: err instanceof Error ? err.message : 'Connection error' },
        'Failed to acquire PostgreSQL connection for analytical query',
      );
      throw new DatabaseUnavailableException();
    }

    try {
      // Defense-in-depth: enforce READ ONLY transaction & statement timeout per query
      await client.query('BEGIN TRANSACTION READ ONLY');
      await client.query(`SET LOCAL statement_timeout = ${Math.trunc(this.queryTimeoutMs)}`);

      const result = await client.query(compiled.sql, compiled.params);
      await client.query('COMMIT');

      const executionTimeMs = Date.now() - startedAt;
      const normalizedRows = result.rows.map((rawRow) =>
        this.normalizeRow(rawRow as Record<string, unknown>, compiled.columns),
      );

      this.logger.log(
        {
          executionTimeMs,
          rowCount: normalizedRows.length,
          dedicatedReadOnlyRole: this.databaseService.usesDedicatedReadOnlyRole,
        },
        'Executed analytical query',
      );

      return {
        rows: normalizedRows,
        executionTimeMs,
      };
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Ignore rollback failure on broken connection
      }

      const pgCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : undefined;

      this.logger.error(
        {
          pgCode,
          err: err instanceof Error ? err.message : 'Query execution error',
        },
        'Analytical query execution failed',
      );

      if (pgCode === '57014') {
        throw new QueryTimeoutException();
      }

      if (
        pgCode === '08006' ||
        pgCode === '08001' ||
        pgCode === '57P01' ||
        (err instanceof Error && /ECONNREFUSED|ENOTFOUND|Connection terminated/i.test(err.message))
      ) {
        throw new DatabaseUnavailableException();
      }

      throw new DatabaseUnavailableException(
        'An error occurred while executing the analytical query. Please try again.',
      );
    } finally {
      client.release();
    }
  }

  private normalizeRow(
    raw: Record<string, unknown>,
    columns: CompiledColumnMeta[],
  ): Record<string, string | number | null> {
    const out: Record<string, string | number | null> = {};
    for (const col of columns) {
      const value = raw[col.key];
      if (value === null || value === undefined) {
        out[col.key] = null;
        continue;
      }

      if (
        col.format === 'number' ||
        col.format === 'currency' ||
        col.format === 'percentage' ||
        col.format === 'decimal'
      ) {
        const numeric = Number(value);
        out[col.key] = Number.isFinite(numeric) ? numeric : 0;
      } else if (value instanceof Date) {
        out[col.key] = value.toISOString().slice(0, 10);
      } else {
        out[col.key] = String(value);
      }
    }
    return out;
  }
}
