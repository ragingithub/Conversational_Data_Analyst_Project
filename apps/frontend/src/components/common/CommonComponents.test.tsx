import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoadingIndicator } from './LoadingIndicator';
import { ErrorMessage } from './ErrorMessage';
import { CopyButton } from './CopyButton';

describe('Common UI Components', () => {
  it('renders LoadingIndicator with status role', () => {
    render(<LoadingIndicator message="Running query..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Running query...');
  });

  it('renders ErrorMessage and calls onDismiss', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <ErrorMessage
        message="Database unavailable"
        code="DATABASE_UNAVAILABLE"
        onDismiss={onDismiss}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Database unavailable');
    expect(screen.getByText(/DATABASE_UNAVAILABLE/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /dismiss error/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('copies text and toggles copied feedback in CopyButton', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    render(<CopyButton text="Executive summary text" label="Copy" copiedLabel="Copied!" />);
    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(writeText).toHaveBeenCalledWith('Executive summary text');
    expect(screen.getByText('Copied!')).toBeInTheDocument();
  });
});
