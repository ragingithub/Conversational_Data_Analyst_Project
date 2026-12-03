import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AnalyticsChatData } from '@cda/shared';
import { AnalyticsResponse } from './AnalyticsResponse';

const CHART_RESPONSE: AnalyticsChatData = {
  conversationId: '11111111-1111-4111-8111-111111111111',
  messageId: '22222222-2222-4222-8222-222222222222',
  question: 'Show monthly onboarding applications by customer segment.',
  answer: 'Across 2 months, total applications reached 745 segmented by customer segment.',
  resultType: 'chart',
  dataset: 'onboarding',
  visualization: {
    type: 'line',
    title: 'Monthly Onboarding Applications by Customer Segment',
    xAxis: 'month',
    yAxis: 'total_applications',
    yAxisLabel: 'Total Applications',
    yAxisFormat: 'number',
    series: [
      { key: 'Retail', label: 'Retail', color: '#1d4ed8' },
      { key: 'SME', label: 'SME', color: '#0f766e' },
    ],
    data: [
      { month: '2026-01', Retail: 240, SME: 112 },
      { month: '2026-02', Retail: 265, SME: 128 },
    ],
  },
  table: {
    columns: [
      { key: 'month', label: 'Month', format: 'text', align: 'left' },
      { key: 'customer_segment', label: 'Customer Segment', format: 'text', align: 'left' },
      { key: 'total_applications', label: 'Total Applications', format: 'number', align: 'right' },
    ],
    rows: [
      { month: '2026-01', customer_segment: 'Retail', total_applications: 240 },
      { month: '2026-01', customer_segment: 'SME', total_applications: 112 },
    ],
  },
  queryPlanSummary: {
    intent: 'trend',
    dataset: 'Onboarding Analytics',
    metrics: ['Total Applications'],
    dimensions: ['Month', 'Customer Segment'],
    filters: [],
  },
  suggestedFollowUps: ['Only show SME', 'Show it as a bar chart'],
  metadata: {
    executionTimeMs: 42,
    rowCount: 2,
    provider: 'mock',
    appliedFiltersCount: 0,
    limitApplied: 200,
    isFollowUp: false,
  },
};

describe('AnalyticsResponse', () => {
  it('renders narrative, visualization controls, table toggle, and follow-up chips', async () => {
    const user = userEvent.setup();
    const onFollowUp = vi.fn();

    render(<AnalyticsResponse data={CHART_RESPONSE} onFollowUpClick={onFollowUp} />);

    expect(
      screen.getByText(/Across 2 months, total applications reached 745/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Onboarding Analytics')).toBeInTheDocument();

    // Switch visualization view to Table
    await user.click(screen.getByRole('button', { name: /^table$/i }));
    expect(screen.getByText('Retail')).toBeInTheDocument();
    expect(screen.getByText('240')).toBeInTheDocument();

    // Click follow-up suggestion chip
    await user.click(screen.getByRole('button', { name: 'Only show SME' }));
    expect(onFollowUp).toHaveBeenCalledWith('Only show SME');
  });

  it('renders KPI cards cleanly for KPI responses', () => {
    const kpiData: AnalyticsChatData = {
      ...CHART_RESPONSE,
      resultType: 'kpi',
      dataset: 'transactions',
      visualization: {
        type: 'kpi',
        title: 'Total Transaction Value — This Month',
        data: [{ total_transaction_value: 1520400 }],
        kpis: [
          {
            id: 'total_transaction_value',
            label: 'Total Transaction Value',
            value: 1520400,
            formattedValue: '$1,520,400.00',
            format: 'currency',
          },
        ],
      },
    };

    render(<AnalyticsResponse data={kpiData} />);
    expect(screen.getByText('$1,520,400.00')).toBeInTheDocument();
    expect(screen.getByText('Total Transaction Value')).toBeInTheDocument();
  });

  it('renders empty state cleanly when no rows match', () => {
    const emptyData: AnalyticsChatData = {
      ...CHART_RESPONSE,
      resultType: 'empty',
      visualization: null,
      table: { columns: [], rows: [] },
    };

    render(<AnalyticsResponse data={emptyData} />);
    expect(screen.getByText(/no matching banking records found/i)).toBeInTheDocument();
  });
});
