import { api } from './api';
import { NotificationItem, PaginationMeta } from '@/types';

export const notificationService = {
  async list(params?: { page?: number; limit?: number; unreadOnly?: boolean }): Promise<{
    items: NotificationItem[];
    unreadCount: number;
    pagination: PaginationMeta;
  }> {
    const res = await api.get('/notifications', { params });
    return res.data.data;
  },

  async markRead(id: string): Promise<{ notification: NotificationItem; unreadCount: number }> {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data.data;
  },

  async markAllRead(): Promise<{ unreadCount: number }> {
    const res = await api.patch('/notifications/read-all');
    return res.data.data;
  },
};
