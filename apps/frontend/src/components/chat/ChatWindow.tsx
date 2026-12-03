import React, { useEffect, useRef } from 'react';
import type { SuggestedQuestion } from '@cda/shared';
import { ChatMessage, type UIMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { SuggestedQuestions } from './SuggestedQuestions';
import { LoadingIndicator } from '../common/LoadingIndicator';
import { ErrorMessage } from '../common/ErrorMessage';

interface ChatWindowProps {
  messages: UIMessage[];
  suggestions: SuggestedQuestion[];
  isLoading: boolean;
  error: { message: string; code?: string } | null;
  onSendMessage: (question: string) => void;
  onDismissError: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  suggestions,
  isLoading,
  error,
  onSendMessage,
  onDismissError,
}) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          {messages.length === 0 ? (
            <SuggestedQuestions
              questions={suggestions}
              onSelect={onSendMessage}
              disabled={isLoading}
            />
          ) : (
            messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                onFollowUpClick={onSendMessage}
              />
            ))
          )}

          {isLoading && <LoadingIndicator />}

          {error && (
            <ErrorMessage
              message={error.message}
              code={error.code}
              onDismiss={onDismissError}
            />
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-8">
        <div className="mx-auto max-w-5xl">
          <ChatInput onSend={onSendMessage} disabled={isLoading} />
        </div>
      </div>
    </div>
  );
};
