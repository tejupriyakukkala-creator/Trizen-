import { api } from './api';
import {
  AdminDashboardData,
  AdminProviderListItem,
  Application,
  Category,
  PaginationMeta,
  Provider,
  ReadinessCheck,
  User,
} from '@/types';

export interface ProviderFilterParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface AdminProviderDetailResponse {
  user: User;
  provider: Provider;
  application: Application;
  readiness: ReadinessCheck;
}

export const adminService = {
  async getDashboard(): Promise<AdminDashboardData> {
    const res = await api.get<{ success: boolean; data: AdminDashboardData }>('/admin/dashboard');
    return res.data.data;
  },

  async listProviders(
    params: ProviderFilterParams
  ): Promise<{ items: AdminProviderListItem[]; pagination: PaginationMeta }> {
    const res = await api.get<{
      success: boolean;
      data: { items: AdminProviderListItem[]; pagination: PaginationMeta };
    }>('/admin/providers', { params });
    return res.data.data;
  },

  async listApplications(
    params: ProviderFilterParams
  ): Promise<{ items: AdminProviderListItem[]; pagination: PaginationMeta }> {
    const res = await api.get<{
      success: boolean;
      data: { items: AdminProviderListItem[]; pagination: PaginationMeta };
    }>('/admin/applications', { params });
    return res.data.data;
  },

  async getProviderDetail(id: string): Promise<AdminProviderDetailResponse> {
    const res = await api.get<{ success: boolean; data: AdminProviderDetailResponse }>(
      `/admin/providers/${id}`
    );
    return res.data.data;
  },

  async reviewApplication(
    providerOrAppId: string,
    payload: {
      action: 'under_review' | 'approve' | 'reject' | 'request_info';
      remarks?: string;
      internalNotes?: string;
    }
  ) {
    const res = await api.patch(`/admin/providers/${providerOrAppId}/review`, payload);
    return res.data;
  },

  async createCategory(payload: {
    name: string;
    description: string;
    subcategories: string[];
  }): Promise<Category> {
    const res = await api.post<{ success: boolean; data: { category: Category } }>(
      '/admin/categories',
      payload
    );
    return res.data.data.category;
  },

  async exportProvidersCsv(params: ProviderFilterParams): Promise<Blob> {
    const res = await api.get('/admin/providers/export', {
      params,
      responseType: 'blob',
    });
    return new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
  },

  async bulkReview(payload: {
    providerIds: string[];
    action: 'under_review' | 'approve' | 'reject';
    remarks?: string;
    internalNotes?: string;
  }) {
    const res = await api.patch('/admin/providers/bulk-review', payload);
    return res.data;
  },

  async getActivityLogs(limit = 40) {
    const res = await api.get('/admin/activity', { params: { limit } });
    return res.data.data.logs;
  },
};
