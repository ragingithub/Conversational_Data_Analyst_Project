import React, { useState } from 'react';
import { Menu, Shield } from 'lucide-react';
import { useAnalyticsChat } from '../../features/analytics/hooks/useAnalyticsChat';
import { Sidebar } from './Sidebar';
import { ChatWindow } from './ChatWindow';

export const ChatLayout: React.FC = () => {
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const {
    conversations,
    activeConversationId,
    messages,
    datasets,
    suggestions,
    health,
    isLoading,
    error,
    sendMessage,
    startNewConversation,
    selectConversation,
    deleteConversation,
    dismissError,
  } = useAnalyticsChat();

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        datasets={datasets}
        health={health}
        isOpenMobile={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        onNewConversation={startNewConversation}
        onSelectConversation={selectConversation}
        onDeleteConversation={deleteConversation}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              aria-label="Open navigation sidebar"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Banking Analytics Assistant
              </h2>
              <p className="hidden text-xs text-slate-500 sm:block">
                Semantic-governed natural-language querying over PostgreSQL
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 sm:inline-flex">
              <Shield className="h-3.5 w-3.5" />
              Parameterized Read-Only Engine
            </span>
          </div>
        </header>

        <ChatWindow
          messages={messages}
          suggestions={suggestions}
          isLoading={isLoading}
          error={error}
          onSendMessage={sendMessage}
          onDismissError={dismissError}
        />
      </main>
    </div>
  );
};
