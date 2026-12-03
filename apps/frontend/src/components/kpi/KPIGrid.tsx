import React from 'react';
import type { KpiCardItem } from '@cda/shared';
import { TrendingUp } from 'lucide-react';

interface KPIGridProps {
  items: KpiCardItem[];
  title?: string;
}

export const KPIGrid: React.FC<KPIGridProps> = ({ items, title }) => {
  if (!items || items.length === 0) return null;

  return (
    <div className="space-y-3">
      {title && (
        <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((kpi) => (
          <div
            key={kpi.id}
            className="rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/70 p-4 shadow-sm transition hover:border-navy-200"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {kpi.label}
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              {kpi.formattedValue}
            </div>
            {kpi.subtitle && (
              <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                {kpi.subtitle}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
