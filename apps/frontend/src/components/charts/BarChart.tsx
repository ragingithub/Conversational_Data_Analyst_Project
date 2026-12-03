import React from 'react';
import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { VisualizationConfig } from '@cda/shared';
import { formatCellValue, formatCompactTick } from '../../utils/formatters';

interface BarChartProps {
  config: VisualizationConfig;
}

export const BarChart: React.FC<BarChartProps> = ({ config }) => {
  const xKey = config.xAxis ?? Object.keys(config.data[0] ?? {})[0];
  const series = config.series && config.series.length > 0
    ? config.series
    : config.yAxis
      ? [{ key: config.yAxis, label: config.yAxisLabel ?? config.yAxis, color: '#1d4ed8' }]
      : [];

  const needsAngledLabels = config.data.length > 6;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-800">{config.title}</h4>
        {config.yAxisLabel && (
          <span className="text-xs font-medium text-slate-500">
            Metric: {config.yAxisLabel}
          </span>
        )}
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RechartsBarChart
            data={config.data}
            margin={{
              top: 10,
              right: 20,
              left: 10,
              bottom: needsAngledLabels ? 64 : 20,
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fill: '#475569', fontSize: 11 }}
              angle={needsAngledLabels ? -32 : 0}
              textAnchor={needsAngledLabels ? 'end' : 'middle'}
              interval={0}
              height={needsAngledLabels ? 72 : 30}
              tickFormatter={(val: string) =>
                String(val).length > 22 ? `${String(val).slice(0, 20)}…` : String(val)
              }
            />
            <YAxis
              tick={{ fill: '#475569', fontSize: 11 }}
              tickFormatter={(val: number) =>
                formatCompactTick(val, config.yAxisFormat)
              }
              width={64}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '0.75rem',
                border: '1px solid #cbd5e1',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                fontSize: '12px',
              }}
              formatter={(value: unknown, name: string) => [
                formatCellValue(
                  typeof value === 'number' || typeof value === 'string' ? value : null,
                  config.yAxisFormat ?? 'number',
                ),
                name,
              ]}
            />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: '12px' }} />}
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
              />
            ))}
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
