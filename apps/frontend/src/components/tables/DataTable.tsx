import React, { useMemo, useState } from 'react';
import type { TableData } from '@cda/shared';
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import clsx from 'clsx';
import {
  downloadCsvFile,
  formatCellValue,
  tableToCsv,
  tableToTsv,
} from '../../utils/formatters';
import { CopyButton } from '../common/CopyButton';

interface DataTableProps {
  table: TableData;
  title?: string;
}

export const DataTable: React.FC<DataTableProps> = ({ table, title }) => {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const sortedRows = useMemo(() => {
    if (!sortKey) return table.rows;
    return [...table.rows].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      const cmp = String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [table.rows, sortKey, sortDir]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleExportCsv = () => {
    const csv = tableToCsv(table);
    const safeName = (title ?? 'analytics-export')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadCsvFile(`${safeName || 'analytics-export'}.csv`, csv);
  };

  const tsvText = useMemo(() => tableToTsv(table), [table]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            {title ?? 'Analytical Data'}
          </span>
          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            {table.rows.length} {table.rows.length === 1 ? 'row' : 'rows'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <CopyButton
            text={tsvText}
            label="Copy Table"
            copiedLabel="Table Copied"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="max-h-96 overflow-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              {table.columns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={clsx(
                      'whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600',
                      col.align === 'right' ? 'text-right' : 'text-left',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className={clsx(
                        'inline-flex items-center gap-1 transition hover:text-slate-900',
                        col.align === 'right' && 'flex-row-reverse',
                      )}
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-navy-600" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-navy-600" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {sortedRows.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className="transition-colors hover:bg-navy-50/40"
              >
                {table.columns.map((col) => (
                  <td
                    key={col.key}
                    className={clsx(
                      'whitespace-nowrap px-4 py-2.5 text-slate-700',
                      col.align === 'right'
                        ? 'text-right font-mono text-xs sm:text-sm'
                        : 'text-left font-medium text-slate-800',
                    )}
                  >
                    {formatCellValue(row[col.key], col.format)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
