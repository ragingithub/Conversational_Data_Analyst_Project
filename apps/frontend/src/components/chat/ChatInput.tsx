import React, { useState } from 'react';
import { Send } from 'lucide-react';

interface ChatInputProps {
  onSend: (question: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

const MAX_LENGTH = 1000;

export const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  disabled = false,
  placeholder = 'Ask a banking analytics question (e.g., "Which branches have the highest rejection rate?")...',
}) => {
  const [value, setValue] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setValidationError('Please enter a business analytics question.');
      return;
    }
    if (trimmed.length > MAX_LENGTH) {
      setValidationError(`Question cannot exceed ${MAX_LENGTH} characters.`);
      return;
    }
    setValidationError(null);
    onSend(trimmed);
    setValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled) {
        handleSubmit();
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-1.5">
      <div className="relative flex items-end gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-sm transition focus-within:border-navy-600 focus-within:ring-2 focus-within:ring-navy-500/20">
        <label htmlFor="analytics-question-input" className="sr-only">
          Ask a natural-language banking analytics question
        </label>
        <textarea
          id="analytics-question-input"
          rows={1}
          value={value}
          disabled={disabled}
          maxLength={MAX_LENGTH}
          onChange={(e) => {
            setValue(e.target.value);
            if (validationError) setValidationError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="max-h-36 min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled}
          aria-label="Send question"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-800 px-4 text-sm font-semibold text-white transition hover:bg-navy-900 focus:outline-none focus:ring-2 focus:ring-navy-500/40 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <span>Send</span>
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center justify-between px-1 text-xs">
        {validationError ? (
          <span role="alert" className="font-medium text-rose-600">
            {validationError}
          </span>
        ) : (
          <span className="text-slate-400">
            Press Enter to submit, Shift+Enter for a new line. Queries execute in read-only mode.
          </span>
        )}
        <span className="text-slate-400">
          {value.length}/{MAX_LENGTH}
        </span>
      </div>
    </form>
  );
};
