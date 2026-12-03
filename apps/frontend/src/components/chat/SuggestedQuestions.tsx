import React from 'react';
import type { SuggestedQuestion } from '@cda/shared';
import { ArrowRight, BarChart3, Building2, CreditCard, Users } from 'lucide-react';

interface SuggestedQuestionsProps {
  questions: SuggestedQuestion[];
  onSelect: (question: string) => void;
  disabled?: boolean;
}

const CATEGORY_ICON: Record<SuggestedQuestion['category'], React.ReactNode> = {
  Onboarding: <BarChart3 className="h-4 w-4 text-navy-600" />,
  Transactions: <CreditCard className="h-4 w-4 text-teal-600" />,
  Branches: <Building2 className="h-4 w-4 text-amber-600" />,
  Customers: <Users className="h-4 w-4 text-indigo-600" />,
};

export const SuggestedQuestions: React.FC<SuggestedQuestionsProps> = ({
  questions,
  onSelect,
  disabled = false,
}) => {
  return (
    <div className="mx-auto max-w-4xl py-6">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-navy-200 bg-navy-50 px-3.5 py-1 text-xs font-semibold text-navy-800">
          Banking Intelligence Workspace
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Ask questions about your banking data
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
          Explore onboarding applications, approval & rejection rates, branch processing
          times, and transaction trends in plain English — no SQL required.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {questions.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(item.question)}
            className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-navy-300 hover:bg-navy-50/40 hover:shadow disabled:cursor-not-allowed disabled:opacity-60"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 transition group-hover:bg-white">
                {CATEGORY_ICON[item.category]}
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {item.category}
                </span>
                <p className="mt-0.5 text-sm font-medium text-slate-800 group-hover:text-navy-900">
                  {item.question}
                </p>
              </div>
            </div>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-navy-600" />
          </button>
        ))}
      </div>
    </div>
  );
};
