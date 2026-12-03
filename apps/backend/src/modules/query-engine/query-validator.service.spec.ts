import { ConfigService } from '@nestjs/config';
import type { AnalyticalQueryPlan } from '@cda/shared';
import { DatasetRegistryService } from '../semantic-layer/dataset-registry';
import { QueryValidatorService } from './query-validator.service';
import { InvalidQueryPlanException } from '../../common/exceptions/analytics.exceptions';

describe('QueryValidatorService', () => {
  let validator: QueryValidatorService;

  beforeEach(() => {
    const registry = new DatasetRegistryService();
    const configService = {
      get: jest.fn((key: string) => (key === 'MAX_QUERY_ROWS' ? 500 : undefined)),
    } as unknown as ConfigService;
    validator = new QueryValidatorService(registry, configService);
  });

  const baseOnboardingPlan: AnalyticalQueryPlan = {
    status: 'plan',
    intent: 'trend',
    dataset: 'onboarding',
    metrics: [{ name: 'total_applications', aggregation: 'count' }],
    dimensions: [{ name: 'month' }, { name: 'customer_segment' }],
    filters: [],
    sort: [{ field: 'month', direction: 'asc' }],
    limit: 100,
    visualization: {
      type: 'line',
      title: 'Monthly Onboarding Applications by Customer Segment',
      xAxis: 'month',
      yAxis: 'total_applications',
      series: 'customer_segment',
    },
  };

  it('accepts a valid onboarding query plan and resolves required joins', () => {
    const validated = validator.validate(baseOnboardingPlan);
    expect(validated.dataset.id).toBe('onboarding');
    expect(validated.metrics).toHaveLength(1);
    expect(validated.dimensions).toHaveLength(2);
    expect(validated.joins.map((j) => j.table)).toEqual(['customers']);
  });

  it('rejects an unsupported column/dimension before query execution', () => {
    const badPlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      dimensions: [{ name: 'secret_ssn_column' }],
    };

    expect(() => validator.validate(badPlan)).toThrow(InvalidQueryPlanException);
    try {
      validator.validate(badPlan);
    } catch (err) {
      expect((err as InvalidQueryPlanException).code).toBe('UNKNOWN_COLUMN');
    }
  });

  it('rejects an invalid metric name', () => {
    const badPlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      metrics: [{ name: 'unauthorized_salary_sum' }],
    };

    try {
      validator.validate(badPlan);
      fail('Expected InvalidQueryPlanException');
    } catch (err) {
      expect(err).toBeInstanceOf(InvalidQueryPlanException);
      expect((err as InvalidQueryPlanException).code).toBe('INVALID_METRIC');
    }
  });

  it('canonicalizes valid enum filter values and rejects invalid enum values', () => {
    const validEnumPlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      filters: [{ field: 'customer_segment', operator: 'eq', value: 'sme' }],
    };
    const validated = validator.validate(validEnumPlan);
    expect(validated.filters[0].value).toBe('SME');

    const invalidEnumPlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      filters: [{ field: 'customer_segment', operator: 'eq', value: 'CryptoWhale' }],
    };
    expect(() => validator.validate(invalidEnumPlan)).toThrow(InvalidQueryPlanException);
  });

  it('rejects unsupported filter operators on a dimension', () => {
    const badOpPlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      filters: [{ field: 'customer_segment', operator: 'gt', value: 'SME' }],
    };
    try {
      validator.validate(badOpPlan);
      fail('Expected InvalidQueryPlanException');
    } catch (err) {
      expect((err as InvalidQueryPlanException).code).toBe('INVALID_FILTER');
    }
  });

  it('rejects sort fields that are not selected in metrics or dimensions', () => {
    const badSortPlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      sort: [{ field: 'rejection_rate', direction: 'desc' }],
    };
    expect(() => validator.validate(badSortPlan)).toThrow(InvalidQueryPlanException);
  });

  it('rejects malformed date filter values', () => {
    const badDatePlan: AnalyticalQueryPlan = {
      ...baseOnboardingPlan,
      filters: [{ field: 'application_date', operator: 'gte', value: '2026-01-01; DROP TABLE customers' }],
    };
    expect(() => validator.validate(badDatePlan)).toThrow(InvalidQueryPlanException);
  });
});
