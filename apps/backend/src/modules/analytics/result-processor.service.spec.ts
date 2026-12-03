import { ConfigService } from '@nestjs/config';
import type { AnalyticalQueryPlan } from '@cda/shared';
import { DatasetRegistryService } from '../semantic-layer/dataset-registry';
import { QueryValidatorService } from '../query-engine/query-validator.service';
import { QueryCompilerService } from '../query-engine/query-compiler.service';
import { ResultProcessorService } from './result-processor.service';

describe('ResultProcessorService', () => {
  let validator: QueryValidatorService;
  let compiler: QueryCompilerService;
  let processor: ResultProcessorService;

  beforeEach(() => {
    const registry = new DatasetRegistryService();
    const config = { get: jest.fn(() => 500) } as unknown as ConfigService;
    validator = new QueryValidatorService(registry, config);
    compiler = new QueryCompilerService();
    processor = new ResultProcessorService();
  });

  it('pivots multi-series monthly segment data for Recharts line charts', () => {
    const plan: AnalyticalQueryPlan = {
      status: 'plan',
      intent: 'trend',
      dataset: 'onboarding',
      metrics: [{ name: 'total_applications' }],
      dimensions: [{ name: 'month' }, { name: 'customer_segment' }],
      filters: [],
      sort: [{ field: 'month', direction: 'asc' }],
      limit: 100,
      visualization: {
        type: 'line',
        title: 'Monthly Applications by Segment',
        xAxis: 'month',
        yAxis: 'total_applications',
        series: 'customer_segment',
      },
    };

    const validated = validator.validate(plan);
    const compiled = compiler.compile(validated);
    const result = processor.process(validated, compiled.columns, [
      { month: '2026-01', customer_segment: 'Retail', total_applications: 220 },
      { month: '2026-01', customer_segment: 'SME', total_applications: 130 },
      { month: '2026-02', customer_segment: 'Retail', total_applications: 250 },
      { month: '2026-02', customer_segment: 'SME', total_applications: 145 },
    ]);

    expect(result.resultType).toBe('chart');
    expect(result.visualization?.type).toBe('line');
    expect(result.visualization?.series?.map((s) => s.key)).toEqual(['Retail', 'SME']);
    expect(result.visualization?.data).toEqual([
      { month: '2026-01', Retail: 220, SME: 130 },
      { month: '2026-02', Retail: 250, SME: 145 },
    ]);
  });

  it('builds formatted KPI cards for single-aggregate queries', () => {
    const plan: AnalyticalQueryPlan = {
      status: 'plan',
      intent: 'kpi',
      dataset: 'transactions',
      metrics: [
        { name: 'total_transaction_value' },
        { name: 'total_transaction_count' },
      ],
      dimensions: [],
      filters: [],
      sort: [],
      limit: 1,
      visualization: { type: 'kpi', title: 'Transaction Totals' },
    };

    const validated = validator.validate(plan);
    const compiled = compiler.compile(validated);
    const result = processor.process(validated, compiled.columns, [
      { total_transaction_value: 1245678.5, total_transaction_count: 1420 },
    ]);

    expect(result.resultType).toBe('kpi');
    expect(result.kpis).toHaveLength(2);
    expect(result.kpis[0].formattedValue).toBe('$1,245,678.50');
    expect(result.kpis[1].formattedValue).toBe('1,420');
  });

  it('returns empty state cleanly when query returns zero rows', () => {
    const plan: AnalyticalQueryPlan = {
      status: 'plan',
      intent: 'comparison',
      dataset: 'onboarding',
      metrics: [{ name: 'total_applications' }],
      dimensions: [{ name: 'branch_name' }],
      filters: [],
      sort: [],
      limit: 20,
      visualization: { type: 'bar' },
    };

    const validated = validator.validate(plan);
    const compiled = compiler.compile(validated);
    const result = processor.process(validated, compiled.columns, []);

    expect(result.resultType).toBe('empty');
    expect(result.visualization).toBeNull();
    expect(result.table.rows).toEqual([]);
  });
});
