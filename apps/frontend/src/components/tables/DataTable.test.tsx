import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TableData } from '@cda/shared';
import { DataTable } from './DataTable';

const SAMPLE_TABLE: TableData = {
  columns: [
    { key: 'branch_name', label: 'Branch', format: 'text', align: 'left' },
    { key: 'rejection_rate', label: 'Rejection Rate (%)', format: 'percentage', align: 'right' },
    { key: 'total_applications', label: 'Total Applications', format: 'number', align: 'right' },
  ],
  rows: [
    { branch_name: 'Detroit Metro Banking', rejection_rate: 28.4, total_applications: 245 },
    { branch_name: 'Austin Tech Corridor', rejection_rate: 10.2, total_applications: 310 },
  ],
};

describe('DataTable', () => {
  it('renders formatted rows and sorts columns on header click', async () => {
    const user = userEvent.setup();
    render(<DataTable table={SAMPLE_TABLE} title="Branch Rejection Rates" />);

    expect(screen.getByText('Detroit Metro Banking')).toBeInTheDocument();
    expect(screen.getByText('28.40%')).toBeInTheDocument();
    expect(screen.getByText('310')).toBeInTheDocument();

    // Click Total Applications header to sort descending (310 first)
    await user.click(screen.getByRole('button', { name: /total applications/i }));
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Austin Tech Corridor');
  });

  it('provides copy table and export CSV actions', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    render(<DataTable table={SAMPLE_TABLE} title="Branch Rejection Rates" />);

    await user.click(screen.getByRole('button', { name: /copy table/i }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('Detroit Metro Banking');

    expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
  });
});
