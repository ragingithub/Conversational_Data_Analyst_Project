import { ConfigService } from '@nestjs/config';
import type { AnalyticalQueryPlan } from '@cda/shared';
import { DatasetRegistryService } from '../semantic-layer/dataset-registry';
import { QueryValidatorService } from './query-validator.service';
import { QueryCompilerService } from './query-compiler.service';

describe('QueryCompilerService', () => {
  let validator: QueryValidatorService;
  let compiler: QueryCompilerService;

  beforeEach(() => {
    const registry = new DatasetRegistryService();
    const configService = {
      get: jest.fn(() => 500),
    } as unknown as ConfigService;
    validator = new QueryValidatorService(registry, configService);
    compiler = new QueryCompilerService();
  });

  it('compiles monthly onboarding applications by customer segment into parameterized SQL', () => {
    const plan: AnalyticalQueryPlan = {
      status: 'plan',
      intent: 'trend',
      dataset: 'onboarding',
      metrics: [{ name: 'total_applications', aggregation: 'count' }],
      dimensions: [{ name: 'month' }, { name: 'customer_segment' }],
      filters: [{ field: 'customer_segment', operator: 'in', value: ['Retail', 'SME'] }],
      sort: [{ field: 'month', direction: 'asc' }],
      limit: 120,
      visualization: {
        type: 'line',
        xAxis: 'month',
        yAxis: 'total_applications',
        series: 'customer_segment',
      },
    };

    const validated = validator.validate(plan);
    const compiled = compiler.compile(validated);

    expect(compiled.sql).toContain('SELECT ');
    expect(compiled.sql).toContain('FROM onboarding_applications oa');
    expect(compiled.sql).toContain('INNER JOIN customers c ON oa.customer_id = c.id');
    expect(compiled.sql).toContain('WHERE c.customer_segment IN ($1, $2)');
    expect(compiled.sql).toContain('GROUP BY ');
    expect(compiled.sql).toContain('ORDER BY "month" ASC');
    expect(compiled.sql).toContain('LIMIT $3');
    expect(compiled.params).toEqual(['Retail', 'SME', 120]);
    // Verify literal filter strings are NOT interpolated into SQL text
    expect(compiled.sql).not.toContain("'Retail'");
    expect(compiled.sql).not.toContain("'SME'");
  });

  it('compiles relative_date filters cleanly with parameterized ISO date bounds', () => {
    const plan: AnalyticalQueryPlan = {
      status: 'plan',
      intent: 'kpi',
      dataset: 'transactions',
      metrics: [{ name: 'total_transaction_value', aggregation: 'sum' }],
      dimensions: [],
      filters: [{ field: 'transaction_date', operator: 'relative_date', value: 'this_month' }],
      sort: [],
      limit: 1,
      visualization: { type: 'kpi' },
    };

    const fixedDate = new Date('2026-06-18T12:00:00Z');
    const validated = validator.validate(plan);
    const compiled = compiler.compile(validated, fixedDate);

    expect(compiled.sql).toContain('WHERE (t.transaction_date >= $1 AND t.transaction_date <= $2)');
    expect(compiled.params).toEqual(['2026-06-01', '2026-06-18', 1]);
  });

  it('parameterizes user string filter values so SQL injection strings stay inert data', () => {
    const plan: AnalyticalQueryPlan = {
      status: 'plan',
      intent: 'comparison',
      dataset: 'onboarding',
      metrics: [{ name: 'rejection_rate' }],
      dimensions: [{ name: 'branch_name' }],
      filters: [{ field: 'branch_name', operator: 'eq', value: "Main' OR '1'='1'; DROP TABLE branches;--" }],
      sort: [{ field: 'rejection_rate', direction: 'desc' }],
      limit: 10,
      visualization: { type: 'bar' },
    };

    const validated = validator.validate(plan);
    const compiled = compiler.compile(validated);

    expect(compiled.sql).toContain('WHERE b.branch_name = $1');
    expect(compiled.sql).not.toContain('DROP TABLE');
    expect(compiled.params[0]).toBe("Main' OR '1'='1'; DROP TABLE branches;--");
  });
});
