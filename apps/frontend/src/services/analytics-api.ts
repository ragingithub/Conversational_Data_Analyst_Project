import type {
  AnalyticsChatData,
  AnalyticsChatRequest,
  ConversationDetail,
  ConversationSummary,
  DatasetSummary,
  HealthStatusData,
  SuggestedQuestion,
} from '@cda/shared';
import { apiRequest } from './api-client';

export const analyticsApi = {
  sendChatMessage(payload: AnalyticsChatRequest): Promise<AnalyticsChatData> {
    return apiRequest<AnalyticsChatData>('/analytics/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getDatasets(): Promise<DatasetSummary[]> {
    return apiRequest<DatasetSummary[]>('/analytics/datasets');
  },

  getSuggestions(): Promise<SuggestedQuestion[]> {
    return apiRequest<SuggestedQuestion[]>('/analytics/suggestions');
  },

  getConversations(): Promise<ConversationSummary[]> {
    return apiRequest<ConversationSummary[]>('/conversations');
  },

  getConversationById(id: string): Promise<ConversationDetail> {
    return apiRequest<ConversationDetail>(`/conversations/${encodeURIComponent(id)}`);
  },

  deleteConversation(id: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest<{ deleted: boolean; id: string }>(
      `/conversations/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  getHealth(): Promise<HealthStatusData> {
    return apiRequest<HealthStatusData>('/health');
  },
};
