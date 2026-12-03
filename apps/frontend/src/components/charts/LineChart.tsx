import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart as RechartsLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { VisualizationConfig } from '@cda/shared';
import { formatCellValue, formatCompactTick } from '../../utils/formatters';

interface LineChartProps {
  config: VisualizationConfig;
}

export const LineChart: React.FC<LineChartProps> = ({ config }) => {
  const xKey = config.xAxis ?? Object.keys(config.data[0] ?? {})[0];
  const series = config.series && config.series.length > 0
    ? config.series
    : config.yAxis
      ? [{ key: config.yAxis, label: config.yAxisLabel ?? config.yAxis, color: '#1d4ed8' }]
      : [];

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
          <RechartsLineChart
            data={config.data}
            margin={{ top: 10, right: 24, left: 10, bottom: 16 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fill: '#475569', fontSize: 11 }}
              padding={{ left: 12, right: 12 }}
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
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2.5}
                dot={{ r: 3.5, strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
              />
            ))}
          </RechartsLineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
