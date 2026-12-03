import { Injectable } from '@nestjs/common';
import type {
  ChartSeriesConfig,
  KpiCardItem,
  ResultType,
  TableColumn,
  TableData,
  ValueFormat,
  VisualizationConfig,
} from '@cda/shared';
import type { CompiledColumnMeta } from '../query-engine/query-compiler.service';
import type { ValidatedQueryPlan } from '../query-engine/query-validator.service';

const CHART_PALETTE = [
  '#1d4ed8', // royal blue
  '#0f766e', // teal
  '#d97706', // amber
  '#7c3aed', // violet
  '#be123c', // crimson
  '#0369a1', // sky
  '#15803d', // emerald
  '#475569', // slate
];

export interface ProcessedAnalyticsResult {
  resultType: ResultType;
  visualization: VisualizationConfig | null;
  table: TableData;
  kpis: KpiCardItem[];
  suggestedFollowUps: string[];
}

@Injectable()
export class ResultProcessorService {
  process(
    plan: ValidatedQueryPlan,
    columns: CompiledColumnMeta[],
    rows: Record<string, string | number | null>[],
  ): ProcessedAnalyticsResult {
    const tableColumns: TableColumn[] = columns.map((col) => ({
      key: col.key,
      label: col.label,
      format: col.format,
      align:
        col.format === 'number' ||
        col.format === 'currency' ||
        col.format === 'percentage' ||
        col.format === 'decimal'
          ? 'right'
          : 'left',
    }));

    const table: TableData = {
      columns: tableColumns,
      rows,
    };

    const suggestedFollowUps = this.buildSuggestedFollowUps(plan);

    // Empty state
    if (rows.length === 0) {
      return {
        resultType: 'empty',
        visualization: null,
        table,
        kpis: [],
        suggestedFollowUps,
      };
    }

    const hint = plan.rawPlan.visualization;
    const title = hint.title ?? `${plan.dataset.name} Analysis`;

    // KPI result (no dimensions or single-row KPI intent)
    if (
      plan.dimensions.length === 0 ||
      (hint.type === 'kpi' && rows.length === 1)
    ) {
      const kpis = this.buildKpis(plan, rows[0]);
      return {
        resultType: 'kpi',
        visualization: {
          type: 'kpi',
          title,
          data: rows,
          kpis,
        },
        table,
        kpis,
        suggestedFollowUps,
      };
    }

    // Explicit table or detail query (too many dimensions or non-chartable)
    if (
      hint.type === 'table' ||
      plan.rawPlan.intent === 'detail' ||
      plan.metrics.length === 0 ||
      plan.dimensions.length > 2
    ) {
      return {
        resultType: 'table',
        visualization: {
          type: 'table',
          title,
          data: rows,
        },
        table,
        kpis: [],
        suggestedFollowUps,
      };
    }

    // Text-only fallback
    if (hint.type === 'text') {
      return {
        resultType: 'text',
        visualization: null,
        table,
        kpis: [],
        suggestedFollowUps,
      };
    }

    // Determine xAxis, yAxis, and optional series dimension
    const xAxis =
      hint.xAxis && plan.dimensions.some((d) => d.name === hint.xAxis)
        ? hint.xAxis
        : plan.dimensions[0].name;

    const yAxisMetric =
      (hint.yAxis && plan.metrics.find((m) => m.name === hint.yAxis)) ??
      plan.metrics[0];

    if (!yAxisMetric) {
      return {
        resultType: 'table',
        visualization: { type: 'table', title, data: rows },
        table,
        kpis: [],
        suggestedFollowUps,
      };
    }

    // Determine if multi-series pivoting applies (e.g. month x customer_segment)
    const seriesDimension =
      hint.series &&
      hint.series !== xAxis &&
      plan.dimensions.some((d) => d.name === hint.series)
        ? hint.series
        : plan.dimensions.length === 2 &&
            xAxis === 'month' &&
            plan.dimensions[1].name !== xAxis
          ? plan.dimensions[1].name
          : undefined;

    let chartData: Record<string, string | number | null>[];
    let seriesConfigs: ChartSeriesConfig[];

    if (seriesDimension) {
      const pivoted = this.pivotMultiSeries(
        rows,
        xAxis,
        seriesDimension,
        yAxisMetric.name,
      );
      chartData = pivoted.data;
      seriesConfigs = pivoted.series;
    } else {
      chartData = rows;
      seriesConfigs = [
        {
          key: yAxisMetric.name,
          label: yAxisMetric.label,
          color: CHART_PALETTE[0],
        },
      ];
    }

    // Guard: if chart data has too many distinct x-axis points for a readable bar chart (> 30) and not a line chart, fall back to table
    const resolvedChartType =
      hint.type === 'line'
        ? 'line'
        : hint.type === 'table_and_bar'
          ? 'table_and_bar'
          : 'bar';

    if (resolvedChartType === 'bar' && chartData.length > 30) {
      return {
        resultType: 'table',
        visualization: {
          type: 'table',
          title,
          data: rows,
        },
        table,
        kpis: [],
        suggestedFollowUps,
      };
    }

    const resultType: ResultType =
      resolvedChartType === 'table_and_bar' ? 'table_and_chart' : 'chart';

    return {
      resultType,
      visualization: {
        type: resolvedChartType,
        title,
        xAxis,
        yAxis: yAxisMetric.name,
        yAxisLabel: yAxisMetric.label,
        yAxisFormat: yAxisMetric.format,
        series: seriesConfigs,
        data: chartData,
      },
      table,
      kpis: [],
      suggestedFollowUps,
    };
  }

  private buildKpis(
    plan: ValidatedQueryPlan,
    row: Record<string, string | number | null>,
  ): KpiCardItem[] {
    return plan.metrics.map((metric) => {
      const rawValue = Number(row[metric.name] ?? 0);
      return {
        id: metric.name,
        label: metric.label,
        value: rawValue,
        formattedValue: this.formatValue(rawValue, metric.format),
        format: metric.format,
        subtitle: metric.description,
      };
    });
  }

  private pivotMultiSeries(
    rows: Record<string, string | number | null>[],
    xAxis: string,
    seriesDim: string,
    metricKey: string,
  ): {
    data: Record<string, string | number | null>[];
    series: ChartSeriesConfig[];
  } {
    const seriesKeys = Array.from(
      new Set(rows.map((r) => String(r[seriesDim] ?? 'Unknown'))),
    );
    const grouped = new Map<string, Record<string, string | number | null>>();

    for (const row of rows) {
      const xVal = String(row[xAxis] ?? '');
      const sVal = String(row[seriesDim] ?? 'Unknown');
      const mVal = Number(row[metricKey] ?? 0);

      let entry = grouped.get(xVal);
      if (!entry) {
        entry = { [xAxis]: xVal };
        for (const sk of seriesKeys) {
          entry[sk] = 0;
        }
        grouped.set(xVal, entry);
      }
      entry[sVal] = mVal;
    }

    const series: ChartSeriesConfig[] = seriesKeys.map((key, idx) => ({
      key,
      label: key,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));

    return {
      data: Array.from(grouped.values()),
      series,
    };
  }

  private buildSuggestedFollowUps(plan: ValidatedQueryPlan): string[] {
    const suggestions: string[] = [];
    const hasSegmentFilter = plan.filters.some(
      (f) => f.dimension.name === 'customer_segment',
    );
    const hasRegionFilter = plan.filters.some(
      (f) => f.dimension.name === 'region',
    );

    if (!hasSegmentFilter) {
      suggestions.push('Only show SME');
    }
    if (plan.rawPlan.visualization.type === 'line') {
      suggestions.push('Show it as a bar chart');
    } else if (plan.rawPlan.visualization.type === 'bar') {
      suggestions.push('Show as a table');
    }
    if (!hasRegionFilter && plan.dataset.id !== 'customers_branches') {
      suggestions.push('Filter to East region');
    }
    if (plan.rawPlan.intent === 'ranking' && plan.limit !== 10) {
      suggestions.push('Show top 10 instead');
    }

    return suggestions.slice(0, 3);
  }

  public formatValue(value: number, format: ValueFormat): string {
    switch (format) {
      case 'currency':
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: 2,
        }).format(value);
      case 'percentage':
        return `${value.toFixed(2)}%`;
      case 'decimal':
        return value.toFixed(2);
      case 'number':
        return new Intl.NumberFormat('en-US').format(value);
      default:
        return String(value);
    }
  }
}
