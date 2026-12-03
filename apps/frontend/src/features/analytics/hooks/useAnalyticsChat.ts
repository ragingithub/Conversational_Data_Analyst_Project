import { useCallback, useEffect, useState } from 'react';
import type {
  ConversationSummary,
  DatasetSummary,
  HealthStatusData,
  SuggestedQuestion,
} from '@cda/shared';
import { analyticsApi } from '../../../services/analytics-api';
import { ApiClientError } from '../../../services/api-client';
import type { UIMessage } from '../../../components/chat/ChatMessage';

const FALLBACK_SUGGESTIONS: SuggestedQuestion[] = [
  {
    id: 'q1',
    question: 'Show monthly onboarding applications by customer segment.',
    category: 'Onboarding',
    dataset: 'onboarding',
  },
  {
    id: 'q2',
    question: 'Which branches have the highest rejection rate?',
    category: 'Branches',
    dataset: 'onboarding',
  },
  {
    id: 'q3',
    question: 'Compare retail and SME onboarding volumes.',
    category: 'Onboarding',
    dataset: 'onboarding',
  },
  {
    id: 'q4',
    question: 'Show the top five customers by transaction value.',
    category: 'Customers',
    dataset: 'transactions',
  },
  {
    id: 'q5',
    question: 'What is the total transaction value this month?',
    category: 'Transactions',
    dataset: 'transactions',
  },
  {
    id: 'q6',
    question: 'Show monthly transaction trends for the last six months.',
    category: 'Transactions',
    dataset: 'transactions',
  },
];

export function useAnalyticsChat() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestedQuestion[]>(FALLBACK_SUGGESTIONS);
  const [health, setHealth] = useState<HealthStatusData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const list = await analyticsApi.getConversations();
      setConversations(list);
    } catch {
      // Non-fatal on initial load if DB not yet seeded
    }
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const [dsRes, sugRes, convRes, healthRes] = await Promise.allSettled([
        analyticsApi.getDatasets(),
        analyticsApi.getSuggestions(),
        analyticsApi.getConversations(),
        analyticsApi.getHealth(),
      ]);

      if (!active) return;
      if (dsRes.status === 'fulfilled') setDatasets(dsRes.value);
      if (sugRes.status === 'fulfilled' && sugRes.value.length > 0) {
        setSuggestions(sugRes.value);
      }
      if (convRes.status === 'fulfilled') setConversations(convRes.value);
      if (healthRes.status === 'fulfilled') setHealth(healthRes.value);
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const sendMessage = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || isLoading) return;

      setError(null);
      const optimisticUserMsg: UIMessage = {
        id: `temp-user-${Date.now()}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimisticUserMsg]);
      setIsLoading(true);

      try {
        const result = await analyticsApi.sendChatMessage({
          conversationId: activeConversationId ?? undefined,
          message: trimmed,
        });

        setActiveConversationId(result.conversationId);

        const assistantMsg: UIMessage = {
          id: result.messageId || `assistant-${Date.now()}`,
          role: 'assistant',
          content: result.answer,
          responsePayload: result,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
        await loadConversations();
      } catch (err) {
        if (err instanceof ApiClientError) {
          setError({ message: err.message, code: err.code });
        } else {
          setError({
            message: 'Something went wrong while running your analytical query.',
          });
        }
      } finally {
        setIsLoading(false);
      }
    },
    [activeConversationId, isLoading, loadConversations],
  );

  const selectConversation = useCallback(async (id: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const detail = await analyticsApi.getConversationById(id);
      setActiveConversationId(detail.id);
      setMessages(
        detail.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          responsePayload: m.responsePayload,
          createdAt: m.createdAt,
        })),
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'Failed to load conversation history.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await analyticsApi.deleteConversation(id);
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (activeConversationId === id) {
          setActiveConversationId(null);
          setMessages([]);
        }
      } catch (err) {
        if (err instanceof ApiClientError) {
          setError({ message: err.message, code: err.code });
        }
      }
    },
    [activeConversationId],
  );

  const startNewConversation = useCallback(() => {
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
  }, []);

  const dismissError = useCallback(() => {
    setError(null);
  }, []);

  return {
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
  };
}
