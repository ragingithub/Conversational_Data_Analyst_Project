import type { VisualizationType } from '../schemas/query-plan.schema';

export type ValueFormat = 'number' | 'currency' | 'percentage' | 'decimal' | 'text' | 'date';

export interface TableColumn {
  key: string;
  label: string;
  format: ValueFormat;
  align?: 'left' | 'right' | 'center';
}

export interface TableData {
  columns: TableColumn[];
  rows: Record<string, string | number | null>[];
}

export interface KpiCardItem {
  id: string;
  label: string;
  value: number | string;
  formattedValue: string;
  format: ValueFormat;
  subtitle?: string;
}

export interface ChartSeriesConfig {
  key: string;
  label: string;
  color: string;
}

export interface VisualizationConfig {
  type: VisualizationType;
  title: string;
  subtitle?: string;
  xAxis?: string;
  yAxis?: string;
  yAxisLabel?: string;
  yAxisFormat?: ValueFormat;
  series?: ChartSeriesConfig[];
  data: Record<string, string | number | null>[];
  kpis?: KpiCardItem[];
}
