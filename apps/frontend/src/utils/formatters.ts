import type { TableData, ValueFormat } from '@cda/shared';

export function formatCellValue(
  value: string | number | null | undefined,
  format: ValueFormat,
): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  if (format === 'currency') {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(num);
  }

  if (format === 'percentage') {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return `${num.toFixed(2)}%`;
  }

  if (format === 'decimal') {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return num.toFixed(2);
  }

  if (format === 'number') {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return new Intl.NumberFormat('en-US').format(num);
  }

  return String(value);
}

export function formatCompactTick(value: number, format?: ValueFormat): string {
  if (!Number.isFinite(value)) return '';
  if (format === 'percentage') return `${value}%`;
  if (format === 'currency') {
    if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
    if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(0)}k`;
    return `$${value}`;
  }
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function tableToCsv(table: TableData): string {
  const header = table.columns.map((col) => escapeCsvCell(col.label)).join(',');
  const lines = table.rows.map((row) =>
    table.columns
      .map((col) => {
        const raw = row[col.key];
        return escapeCsvCell(raw === null || raw === undefined ? '' : String(raw));
      })
      .join(','),
  );
  return [header, ...lines].join('\r\n');
}

export function tableToTsv(table: TableData): string {
  const header = table.columns.map((col) => col.label).join('\t');
  const lines = table.rows.map((row) =>
    table.columns
      .map((col) => formatCellValue(row[col.key], col.format))
      .join('\t'),
  );
  return [header, ...lines].join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
