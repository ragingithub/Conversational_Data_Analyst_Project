import React, { useState } from 'react';
import type { AnalyticsChatData } from '@cda/shared';
import {
  BarChart3,
  Clock,
  Database,
  HelpCircle,
  Info,
  LineChart as LineChartIcon,
  Table2,
} from 'lucide-react';
import clsx from 'clsx';
import { CopyButton } from '../common/CopyButton';
import { KPIGrid } from '../kpi/KPIGrid';
import { BarChart } from '../charts/BarChart';
import { LineChart } from '../charts/LineChart';
import { DataTable } from '../tables/DataTable';

interface AnalyticsResponseProps {
  data: AnalyticsChatData;
  onFollowUpClick?: (question: string) => void;
}

type ViewMode = 'auto' | 'bar' | 'line' | 'table';

export const AnalyticsResponse: React.FC<AnalyticsResponseProps> = ({
  data,
  onFollowUpClick,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('auto');

  const viz = data.visualization;
  const hasTable = Boolean(data.table && data.table.rows.length > 0);
  const isChartable = Boolean(
    viz &&
      (viz.type === 'bar' ||
        viz.type === 'line' ||
        viz.type === 'table_and_bar') &&
      viz.data.length > 0,
  );

  const effectiveChartType: 'bar' | 'line' | null = isChartable
    ? viewMode === 'bar'
      ? 'bar'
      : viewMode === 'line'
        ? 'line'
        : viz?.type === 'line'
          ? 'line'
          : 'bar'
    : null;

  const showChart = isChartable && viewMode !== 'table';
  const showTable =
    hasTable &&
    (viewMode === 'table' ||
      viz?.type === 'table' ||
      viz?.type === 'table_and_bar' ||
      (!showChart && data.resultType !== 'kpi'));

  return (
    <div className="space-y-4">
      {/* Header badge strip + copy action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {data.queryPlanSummary?.dataset && (
            <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 font-medium text-navy-800">
              <Database className="h-3 w-3" />
              {data.queryPlanSummary.dataset}
            </span>
          )}
          {data.metadata.rowCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
              {data.metadata.rowCount} records
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-500">
            <Clock className="h-3 w-3" />
            {data.metadata.executionTimeMs}ms
          </span>
          {data.metadata.isFollowUp && (
            <span className="rounded-full bg-teal-50 px-2 py-0.5 font-medium text-teal-700">
              Follow-up context
            </span>
          )}
        </div>

        <CopyButton text={data.answer} label="Copy Response" copiedLabel="Copied" />
      </div>

      {/* Narrative answer */}
      <p className="text-sm leading-relaxed text-slate-800">{data.answer}</p>

      {/* Applied filters summary */}
      {data.queryPlanSummary && data.queryPlanSummary.filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-slate-500">Active filters:</span>
          {data.queryPlanSummary.filters.map((f, idx) => (
            <span
              key={idx}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700"
            >
              {f}
            </span>
          ))}
        </div>
      )}

      {/* Clarification or Unsupported state */}
      {(data.resultType === 'clarification' || data.resultType === 'unsupported') && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-900">
          {data.resultType === 'clarification' ? (
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          )}
          <span>
            {data.resultType === 'clarification'
              ? 'Select a suggested question below or specify a banking metric, branch, or customer segment.'
              : 'Supported domains: Onboarding Applications, Banking Transactions, and Customer Segments.'}
          </span>
        </div>
      )}

      {/* Empty state */}
      {data.resultType === 'empty' && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <p className="text-sm font-medium text-slate-700">
            No matching banking records found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try expanding the date range or relaxing your segment/region filters.
          </p>
        </div>
      )}

      {/* KPI Grid */}
      {viz?.type === 'kpi' && viz.kpis && viz.kpis.length > 0 && (
        <KPIGrid items={viz.kpis} title={viz.title} />
      )}

      {/* Visualization controls when chartable */}
      {isChartable && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="group"
            aria-label="Visualization controls"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100/70 p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('bar')}
              className={clsx(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition',
                showChart && effectiveChartType === 'bar'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Bar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('line')}
              className={clsx(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition',
                showChart && effectiveChartType === 'line'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <LineChartIcon className="h-3.5 w-3.5" />
              Line
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={clsx(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition',
                viewMode === 'table'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        </div>
      )}

      {/* Charts */}
      {showChart && viz && effectiveChartType === 'bar' && <BarChart config={viz} />}
      {showChart && viz && effectiveChartType === 'line' && <LineChart config={viz} />}

      {/* Interactive Table */}
      {showTable && data.table && (
        <DataTable table={data.table} title={viz?.title} />
      )}

      {/* Expandable raw table toggle when viewing chart only */}
      {showChart && !showTable && hasTable && data.table && (
        <details className="group">
          <summary className="cursor-pointer select-none text-xs font-medium text-navy-700 hover:text-navy-900">
            View underlying data table ({data.table.rows.length} rows) & CSV export
          </summary>
          <div className="mt-2.5">
            <DataTable table={data.table} title={viz?.title} />
          </div>
        </details>
      )}

      {/* Follow-up prompt chips */}
      {data.suggestedFollowUps &&
        data.suggestedFollowUps.length > 0 &&
        onFollowUpClick && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs font-medium text-slate-500">Follow up:</span>
            {data.suggestedFollowUps.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onFollowUpClick(q)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-navy-300 hover:bg-navy-50 hover:text-navy-900"
              >
                {q}
              </button>
            ))}
          </div>
        )}
    </div>
  );
};
