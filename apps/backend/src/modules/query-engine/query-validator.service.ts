import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AnalyticalQueryPlanSchema,
  RelativeDatePresetSchema,
  type AnalyticalQueryPlan,
  type QueryFilter,
  type QuerySort,
} from '@cda/shared';
import { InvalidQueryPlanException } from '../../../common/exceptions/analytics.exceptions';
import { DatasetRegistryService } from '../../semantic-layer/dataset-registry';
import type {
  DatasetDefinition,
  DimensionDefinition,
  MetricDefinition,
  TableJoinDefinition,
} from '../../semantic-layer/types/semantic.types';

export interface ValidatedFilter {
  dimension: DimensionDefinition;
  operator: QueryFilter['operator'];
  value: QueryFilter['value'];
}

export interface ValidatedQueryPlan {
  rawPlan: AnalyticalQueryPlan;
  dataset: DatasetDefinition;
  metrics: MetricDefinition[];
  dimensions: DimensionDefinition[];
  filters: ValidatedFilter[];
  sort: QuerySort[];
  limit: number;
  joins: TableJoinDefinition[];
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH_REGEX = /^\d{4}-\d{2}$/;
const MAX_METRICS = 6;
const MAX_DIMENSIONS = 4;
const MAX_FILTERS = 8;

@Injectable()
export class QueryValidatorService {
  private readonly maxQueryRows: number;

  constructor(
    private readonly datasetRegistry: DatasetRegistryService,
    private readonly configService: ConfigService,
  ) {
    this.maxQueryRows = this.configService.get<number>('MAX_QUERY_ROWS') ?? 500;
  }

  validate(plan: AnalyticalQueryPlan): ValidatedQueryPlan {
    // 1. Re-validate structural contract with Zod
    const schemaCheck = AnalyticalQueryPlanSchema.safeParse(plan);
    if (!schemaCheck.success) {
      throw new InvalidQueryPlanException(
        'The generated analytical query plan does not satisfy schema requirements.',
        'INVALID_QUERY_PLAN',
        schemaCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      );
    }

    const validPlan = schemaCheck.data;

    // 2. Validate dataset allowlist
    const dataset = this.datasetRegistry.getDataset(validPlan.dataset);
    if (!dataset) {
      throw new InvalidQueryPlanException(
        `Dataset "${validPlan.dataset}" is not registered in the semantic layer.`,
        'UNKNOWN_DATASET',
      );
    }

    // 3. Enforce query complexity limits
    if (validPlan.metrics.length === 0 && validPlan.dimensions.length === 0) {
      throw new InvalidQueryPlanException(
        'An analytical query must select at least one metric or dimension.',
        'INVALID_QUERY_PLAN',
      );
    }
    if (validPlan.metrics.length > MAX_METRICS) {
      throw new InvalidQueryPlanException(
        `A query may request at most ${MAX_METRICS} metrics.`,
        'QUERY_COMPLEXITY_EXCEEDED',
      );
    }
    if (validPlan.dimensions.length > MAX_DIMENSIONS) {
      throw new InvalidQueryPlanException(
        `A query may group by at most ${MAX_DIMENSIONS} dimensions.`,
        'QUERY_COMPLEXITY_EXCEEDED',
      );
    }
    if (validPlan.filters.length > MAX_FILTERS) {
      throw new InvalidQueryPlanException(
        `A query may apply at most ${MAX_FILTERS} filters.`,
        'QUERY_COMPLEXITY_EXCEEDED',
      );
    }

    const requiredTables = new Set<string>([dataset.baseTable]);

    // 4. Validate metrics against dataset allowlist
    const resolvedMetrics: MetricDefinition[] = [];
    const seenMetricNames = new Set<string>();
    for (const metricSel of validPlan.metrics) {
      const def = this.datasetRegistry.getMetric(dataset.id, metricSel.name);
      if (!def) {
        throw new InvalidQueryPlanException(
          `Metric "${metricSel.name}" is not supported in dataset "${dataset.id}".`,
          'INVALID_METRIC',
        );
      }
      if (!seenMetricNames.has(def.name)) {
        seenMetricNames.add(def.name);
        resolvedMetrics.push(def);
        def.requiredTables.forEach((t) => requiredTables.add(t));
      }
    }

    // 5. Validate dimensions against dataset allowlist
    const resolvedDimensions: DimensionDefinition[] = [];
    const seenDimensionNames = new Set<string>();
    for (const dimSel of validPlan.dimensions) {
      const def = this.datasetRegistry.getDimension(dataset.id, dimSel.name);
      if (!def) {
        throw new InvalidQueryPlanException(
          `Column or dimension "${dimSel.name}" is not allowed in dataset "${dataset.id}".`,
          'UNKNOWN_COLUMN',
        );
      }
      if (!seenDimensionNames.has(def.name)) {
        seenDimensionNames.add(def.name);
        resolvedDimensions.push(def);
        def.requiredTables.forEach((t) => requiredTables.add(t));
      }
    }

    // 6. Validate filters, operators, and values
    const validatedFilters: ValidatedFilter[] = [];
    for (const filter of validPlan.filters) {
      const dim = this.datasetRegistry.getDimension(dataset.id, filter.field);
      if (!dim) {
        throw new InvalidQueryPlanException(
          `Filter field "${filter.field}" is not allowed in dataset "${dataset.id}".`,
          'UNKNOWN_COLUMN',
        );
      }
      if (!dim.allowedOperators.includes(filter.operator)) {
        throw new InvalidQueryPlanException(
          `Filter operator "${filter.operator}" is not supported for field "${filter.field}".`,
          'INVALID_FILTER',
        );
      }

      const canonicalValue = this.validateAndNormalizeFilterValue(dim, filter);
      dim.requiredTables.forEach((t) => requiredTables.add(t));
      validatedFilters.push({
        dimension: dim,
        operator: filter.operator,
        value: canonicalValue,
      });
    }

    // 7. Validate sort fields belong to selected metrics or dimensions
    const selectableFields = new Set<string>([
      ...resolvedMetrics.map((m) => m.name),
      ...resolvedDimensions.map((d) => d.name),
    ]);
    for (const sortSpec of validPlan.sort) {
      if (!selectableFields.has(sortSpec.field)) {
        throw new InvalidQueryPlanException(
          `Sort field "${sortSpec.field}" must be one of the selected metrics or dimensions.`,
          'INVALID_QUERY_PLAN',
        );
      }
    }

    // 8. Validate all required tables belong strictly to dataset's allowed table set
    for (const table of requiredTables) {
      if (!dataset.allowedTables.includes(table)) {
        throw new InvalidQueryPlanException(
          `Cross-dataset table access to "${table}" is not permitted.`,
          'INVALID_QUERY_PLAN',
        );
      }
    }

    const joins = this.datasetRegistry.resolveRequiredJoins(dataset.id, requiredTables);
    const boundedLimit = Math.min(Math.max(1, validPlan.limit), this.maxQueryRows);

    return {
      rawPlan: {
        ...validPlan,
        limit: boundedLimit,
      },
      dataset,
      metrics: resolvedMetrics,
      dimensions: resolvedDimensions,
      filters: validatedFilters,
      sort: validPlan.sort,
      limit: boundedLimit,
      joins,
    };
  }

  private validateAndNormalizeFilterValue(
    dim: DimensionDefinition,
    filter: QueryFilter,
  ): QueryFilter['value'] {
    if (filter.operator === 'relative_date') {
      if (typeof filter.value !== 'string') {
        throw new InvalidQueryPlanException(
          `Relative date filter on "${dim.name}" must be a preset string.`,
          'INVALID_FILTER',
        );
      }
      const preset = RelativeDatePresetSchema.safeParse(filter.value);
      if (!preset.success) {
        throw new InvalidQueryPlanException(
          `Unsupported relative date preset "${filter.value}" on "${dim.name}".`,
          'INVALID_FILTER',
        );
      }
      return preset.data;
    }

    if (filter.operator === 'in') {
      const list = Array.isArray(filter.value) ? filter.value : [filter.value];
      if (list.length === 0) {
        throw new InvalidQueryPlanException(
          `Filter "in" on "${dim.name}" requires at least one value.`,
          'INVALID_FILTER',
        );
      }
      return list.map((v) => this.validateSingleValue(dim, v));
    }

    if (filter.operator === 'between') {
      if (!Array.isArray(filter.value) || filter.value.length !== 2) {
        throw new InvalidQueryPlanException(
          `Filter "between" on "${dim.name}" requires an array of exactly two values.`,
          'INVALID_FILTER',
        );
      }
      return [
        this.validateSingleValue(dim, filter.value[0]),
        this.validateSingleValue(dim, filter.value[1]),
      ];
    }

    if (Array.isArray(filter.value)) {
      throw new InvalidQueryPlanException(
        `Operator "${filter.operator}" on "${dim.name}" expects a single scalar value.`,
        'INVALID_FILTER',
      );
    }

    return this.validateSingleValue(dim, filter.value);
  }

  private validateSingleValue(
    dim: DimensionDefinition,
    val: string | number,
  ): string | number {
    if (dim.dataType === 'enum' && dim.allowedValues) {
      const strVal = String(val).trim();
      const matched = dim.allowedValues.find(
        (allowed) => allowed.toLowerCase() === strVal.toLowerCase(),
      );
      if (!matched) {
        throw new InvalidQueryPlanException(
          `Value "${strVal}" is not a valid option for "${dim.name}". Allowed values: ${dim.allowedValues.join(', ')}.`,
          'INVALID_FILTER',
        );
      }
      return matched;
    }

    if (dim.dataType === 'date') {
      const strVal = String(val).trim();
      if (!ISO_DATE_REGEX.test(strVal)) {
        throw new InvalidQueryPlanException(
          `Date filter value "${strVal}" on "${dim.name}" must use YYYY-MM-DD format.`,
          'INVALID_FILTER',
        );
      }
      return strVal;
    }

    if (dim.name === 'month') {
      const strVal = String(val).trim();
      if (!YEAR_MONTH_REGEX.test(strVal)) {
        throw new InvalidQueryPlanException(
          `Month filter value "${strVal}" must use YYYY-MM format.`,
          'INVALID_FILTER',
        );
      }
      return strVal;
    }

    if (dim.dataType === 'number') {
      const num = Number(val);
      if (!Number.isFinite(num)) {
        throw new InvalidQueryPlanException(
          `Numeric filter value "${String(val)}" on "${dim.name}" is invalid.`,
          'INVALID_FILTER',
        );
      }
      return num;
    }

    const text = String(val).trim();
    if (text.length === 0 || text.length > 128) {
      throw new InvalidQueryPlanException(
        `Filter value on "${dim.name}" must be between 1 and 128 characters.`,
        'INVALID_FILTER',
      );
    }
    return text;
  }
}
