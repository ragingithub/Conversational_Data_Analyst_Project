import React from 'react';
import type { AnalyticsChatData } from '@cda/shared';
import { Sparkles, User } from 'lucide-react';
import { AnalyticsResponse } from './AnalyticsResponse';

export interface UIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  responsePayload?: AnalyticsChatData | null;
  createdAt: string;
}

interface ChatMessageProps {
  message: UIMessage;
  onFollowUpClick?: (question: string) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  onFollowUpClick,
}) => {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-2xl items-start gap-2.5">
          <div className="rounded-2xl rounded-tr-sm bg-navy-800 px-4 py-3 text-sm leading-relaxed text-white shadow-sm">
            {message.content}
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
            <User className="h-4 w-4" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white shadow-sm">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-5 shadow-sm">
        {message.responsePayload ? (
          <AnalyticsResponse
            data={message.responsePayload}
            onFollowUpClick={onFollowUpClick}
          />
        ) : (
          <p className="text-sm leading-relaxed text-slate-800">
            {message.content}
          </p>
        )}
      </div>
    </div>
  );
};
