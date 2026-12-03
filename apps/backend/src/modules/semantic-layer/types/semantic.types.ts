import type {
  AggregationFunction,
  DatasetId,
  FilterOperator,
  ValueFormat,
} from '@cda/shared';

export type DimensionDataType = 'string' | 'enum' | 'date' | 'number';

export interface TableJoinDefinition {
  table: string;
  alias: string;
  joinSql: string;
}

export interface MetricDefinition {
  name: string;
  label: string;
  description: string;
  aggregation: AggregationFunction;
  sqlExpression: string;
  format: ValueFormat;
  requiredTables: string[];
}

export interface DimensionDefinition {
  name: string;
  label: string;
  description: string;
  sqlExpression: string;
  filterSqlExpression?: string;
  dataType: DimensionDataType;
  allowedOperators: FilterOperator[];
  allowedValues?: readonly string[];
  requiredTables: string[];
  format: ValueFormat;
}

export interface DatasetDefinition {
  id: DatasetId;
  name: string;
  description: string;
  baseTable: string;
  baseAlias: string;
  dateField: string;
  allowedTables: string[];
  joins: Record<string, TableJoinDefinition>;
  metrics: Record<string, MetricDefinition>;
  dimensions: Record<string, DimensionDefinition>;
}
