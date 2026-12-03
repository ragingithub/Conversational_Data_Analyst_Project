import { Injectable } from '@nestjs/common';
import type { RelativeDatePreset, ValueFormat } from '@cda/shared';
import { QuerySecurityException } from '../../../common/exceptions/analytics.exceptions';
import type { ValidatedFilter, ValidatedQueryPlan } from './query-validator.service';

export interface CompiledColumnMeta {
  key: string;
  label: string;
  format: ValueFormat;
  kind: 'dimension' | 'metric';
}

export interface CompiledQuery {
  sql: string;
  params: unknown[];
  columns: CompiledColumnMeta[];
}

const SAFE_ALIAS_REGEX = /^[a-z][a-z0-9_]{0,62}$/;
const FORBIDDEN_SQL_PATTERN =
  /\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|copy|execute|call|do\s+\$\$)\b/i;

@Injectable()
export class QueryCompilerService {
  compile(plan: ValidatedQueryPlan, referenceDate: Date = new Date()): CompiledQuery {
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    const selectFragments: string[] = [];
    const groupByFragments: string[] = [];
    const columns: CompiledColumnMeta[] = [];

    // 1. SELECT dimensions (exclusively from registry allowlist expressions)
    for (const dim of plan.dimensions) {
      this.assertSafeAlias(dim.name);
      selectFragments.push(`${dim.sqlExpression} AS "${dim.name}"`);
      groupByFragments.push(dim.sqlExpression);
      columns.push({
        key: dim.name,
        label: dim.label,
        format: dim.format,
        kind: 'dimension',
      });
    }

    // 2. SELECT metrics (exclusively from registry allowlist expressions)
    for (const metric of plan.metrics) {
      this.assertSafeAlias(metric.name);
      selectFragments.push(`${metric.sqlExpression} AS "${metric.name}"`);
      columns.push({
        key: metric.name,
        label: metric.label,
        format: metric.format,
        kind: 'metric',
      });
    }

    // 3. FROM & allowlisted JOINs
    const fromClause = `FROM ${plan.dataset.baseTable} ${plan.dataset.baseAlias}`;
    const joinClause = plan.joins.map((j) => j.joinSql).join('\n');

    // 4. Parameterized WHERE clauses
    const whereFragments: string[] = [];
    for (const filter of plan.filters) {
      whereFragments.push(this.compileFilter(filter, addParam, referenceDate));
    }

    // 5. GROUP BY (required whenever dimensions are present alongside metrics)
    const groupByClause =
      groupByFragments.length > 0 ? `GROUP BY ${groupByFragments.join(', ')}` : '';

    // 6. ORDER BY (aliases verified strictly against selected column names)
    const orderByFragments = plan.sort.map((s) => {
      this.assertSafeAlias(s.field);
      const dir = s.direction === 'desc' ? 'DESC' : 'ASC';
      return `"${s.field}" ${dir}`;
    });
    const orderByClause =
      orderByFragments.length > 0 ? `ORDER BY ${orderByFragments.join(', ')}` : '';

    // 7. Parameterized LIMIT
    const limitPlaceholder = addParam(plan.limit);
    const limitClause = `LIMIT ${limitPlaceholder}`;

    const sqlParts = [
      `SELECT ${selectFragments.join(', ')}`,
      fromClause,
      joinClause,
      whereFragments.length > 0 ? `WHERE ${whereFragments.join(' AND ')}` : '',
      groupByClause,
      orderByClause,
      limitClause,
    ].filter((part) => part.trim().length > 0);

    const compiledSql = sqlParts.join('\n');
    this.assertCompiledSqlSafe(compiledSql);

    return {
      sql: compiledSql,
      params,
      columns,
    };
  }

  private compileFilter(
    filter: ValidatedFilter,
    addParam: (value: unknown) => string,
    referenceDate: Date,
  ): string {
    const expr = filter.dimension.filterSqlExpression ?? filter.dimension.sqlExpression;

    switch (filter.operator) {
      case 'eq':
        return `${expr} = ${addParam(filter.value)}`;
      case 'neq':
        return `${expr} <> ${addParam(filter.value)}`;
      case 'gt':
        return `${expr} > ${addParam(filter.value)}`;
      case 'gte':
        return `${expr} >= ${addParam(filter.value)}`;
      case 'lt':
        return `${expr} < ${addParam(filter.value)}`;
      case 'lte':
        return `${expr} <= ${addParam(filter.value)}`;
      case 'in': {
        const list = Array.isArray(filter.value) ? filter.value : [filter.value];
        const placeholders = list.map((item) => addParam(item)).join(', ');
        return `${expr} IN (${placeholders})`;
      }
      case 'between': {
        const [start, end] = filter.value as [string | number, string | number];
        return `${expr} BETWEEN ${addParam(start)} AND ${addParam(end)}`;
      }
      case 'relative_date': {
        const { startDate, endDate } = this.resolveRelativeDateRange(
          filter.value as RelativeDatePreset,
          referenceDate,
        );
        return `(${expr} >= ${addParam(startDate)} AND ${expr} <= ${addParam(endDate)})`;
      }
    }
  }

  private resolveRelativeDateRange(
    preset: RelativeDatePreset,
    referenceDate: Date,
  ): { startDate: string; endDate: string } {
    const year = referenceDate.getUTCFullYear();
    const month = referenceDate.getUTCMonth();
    const day = referenceDate.getUTCDate();

    const format = (d: Date): string => {
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${dd}`;
    };

    const today = new Date(Date.UTC(year, month, day));

    switch (preset) {
      case 'this_month':
        return {
          startDate: format(new Date(Date.UTC(year, month, 1))),
          endDate: format(today),
        };
      case 'last_month':
        return {
          startDate: format(new Date(Date.UTC(year, month - 1, 1))),
          endDate: format(new Date(Date.UTC(year, month, 0))),
        };
      case 'last_30_days':
        return {
          startDate: format(new Date(Date.UTC(year, month, day - 30))),
          endDate: format(today),
        };
      case 'last_3_months':
        return {
          startDate: format(new Date(Date.UTC(year, month - 2, 1))),
          endDate: format(today),
        };
      case 'last_6_months':
        return {
          startDate: format(new Date(Date.UTC(year, month - 5, 1))),
          endDate: format(today),
        };
      case 'last_12_months':
        return {
          startDate: format(new Date(Date.UTC(year, month - 11, 1))),
          endDate: format(today),
        };
      case 'this_year':
        return {
          startDate: format(new Date(Date.UTC(year, 0, 1))),
          endDate: format(today),
        };
    }
  }

  private assertSafeAlias(alias: string): void {
    if (!SAFE_ALIAS_REGEX.test(alias)) {
      throw new QuerySecurityException(`Unsafe SQL column alias rejected: ${alias}`);
    }
  }

  private assertCompiledSqlSafe(sqlText: string): void {
    const trimmed = sqlText.trim();
    if (!trimmed.startsWith('SELECT ')) {
      throw new QuerySecurityException('Compiled analytical query must be a SELECT statement.');
    }
    if (trimmed.includes(';')) {
      throw new QuerySecurityException('Multi-statement SQL is strictly prohibited.');
    }
    // Strip single-quoted string constants from registry expressions before scanning keywords
    const withoutLiterals = trimmed.replace(/'[^']*'/g, "''");
    if (FORBIDDEN_SQL_PATTERN.test(withoutLiterals)) {
      throw new QuerySecurityException(
        'Compiled SQL failed read-only statement verification.',
      );
    }
  }
}
