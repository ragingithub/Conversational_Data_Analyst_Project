import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatInput } from './ChatInput';

describe('ChatInput', () => {
  it('shows validation message when submitting an empty question', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<ChatInput onSend={onSend} />);

    await user.click(screen.getByRole('button', { name: /send question/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /please enter a business analytics question/i,
    );
    expect(onSend).not.toHaveBeenCalled();
  });

  it('submits trimmed question and clears textarea', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<ChatInput onSend={onSend} />);

    const textarea = screen.getByLabelText(/natural-language banking analytics question/i);
    await user.type(textarea, '  Which branches have the highest rejection rate?  ');
    await user.click(screen.getByRole('button', { name: /send question/i }));

    expect(onSend).toHaveBeenCalledWith(
      'Which branches have the highest rejection rate?',
    );
    expect(textarea).toHaveValue('');
  });

  it('submits on Enter key press when not disabled', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<ChatInput onSend={onSend} />);

    const textarea = screen.getByLabelText(/natural-language banking analytics question/i);
    await user.type(textarea, 'What is the total transaction value this month?{enter}');

    expect(onSend).toHaveBeenCalledWith(
      'What is the total transaction value this month?',
    );
  });
});
