import React, { useState } from 'react';
import type {
  ConversationSummary,
  DatasetSummary,
  HealthStatusData,
} from '@cda/shared';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Landmark,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import clsx from 'clsx';

interface SidebarProps {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  datasets: DatasetSummary[];
  health: HealthStatusData | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  datasets,
  health,
  isOpenMobile,
  onCloseMobile,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
}) => {
  const [showDatasets, setShowDatasets] = useState(false);

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        aria-label="Analytics sidebar"
        className={clsx(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-navy-950 text-slate-200 transition-transform duration-200 lg:static lg:translate-x-0',
          isOpenMobile ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-500 to-teal-500 text-white shadow">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">
                FinSight BI
              </h1>
              <p className="text-[11px] text-slate-400">
                Conversational Data Analyst
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New Conversation Button */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => {
              onNewConversation();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-400"
          >
            <Plus className="h-4 w-4" />
            <span>New Conversation</span>
          </button>
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Recent Analyses
          </div>

          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500">
              Your analytical sessions will appear here.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <li key={conv.id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className={clsx(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 pr-8 text-left text-xs transition',
                        isActive
                          ? 'bg-white/15 font-semibold text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete conversation ${conv.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      className="absolute right-1.5 rounded p-1 text-slate-400 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Semantic Datasets Explorer */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => setShowDatasets((v) => !v)}
              className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200"
            >
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5" />
                Semantic Datasets ({datasets.length})
              </span>
              {showDatasets ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>

            {showDatasets && (
              <div className="mt-2 space-y-2 px-2">
                {datasets.map((ds) => (
                  <div
                    key={ds.id}
                    className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs"
                  >
                    <div className="font-semibold text-white">{ds.name}</div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {ds.metrics.length} metrics • {ds.dimensions.length} dimensions
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer System Status */}
        <div className="border-t border-white/10 px-4 py-3 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Read-Only SQL
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
              {health?.aiProvider ?? 'mock'} AI
            </span>
          </div>
          {health && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
              <span
                className={clsx(
                  'h-2 w-2 rounded-full',
                  health.database === 'connected' ? 'bg-emerald-400' : 'bg-rose-400',
                )}
              />
              <span>
                PostgreSQL {health.database === 'connected' ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
