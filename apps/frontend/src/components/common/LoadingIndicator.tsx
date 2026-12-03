import React from 'react';
import { Sparkles } from 'lucide-react';

interface LoadingIndicatorProps {
  message?: string;
}

export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  message = 'Interpreting question, validating query plan, and querying banking data...',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
        <Sparkles className="h-4 w-4 animate-pulse" />
      </div>
      <div className="flex-1 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>{message}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 animate-bounce rounded-full bg-navy-600 [animation-delay:-0.3s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-navy-500 [animation-delay:-0.15s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-navy-400" />
        </div>
      </div>
    </div>
  );
};
