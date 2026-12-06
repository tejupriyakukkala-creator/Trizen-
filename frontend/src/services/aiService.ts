import { api } from './api';

export interface AiAssistResponse {
  reply: string;
  suggestions: string[];
  mode: 'llm' | 'rule-based';
}

export const aiService = {
  async assist(payload: {
    message: string;
    language?: string;
    contextPage?: string;
  }): Promise<AiAssistResponse> {
    const res = await api.post<{ success: boolean; data: AiAssistResponse }>('/ai/assist', payload);
    return res.data.data;
  },
};
