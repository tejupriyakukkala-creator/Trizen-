import { api } from './api';
import {
  Category,
  DocumentType,
  ProviderProfileBundle,
  VerificationDocument,
} from '@/types';

export const providerService = {
  async getCategories(): Promise<Category[]> {
    const res = await api.get<{ success: boolean; data: { categories: Category[] } }>('/categories');
    return res.data.data.categories;
  },

  async getProfile(): Promise<ProviderProfileBundle> {
    const res = await api.get<{ success: boolean; data: ProviderProfileBundle }>('/providers/profile');
    return res.data.data;
  },

  async updateProfile(payload: Record<string, unknown>) {
    const res = await api.put('/providers/profile', payload);
    return res.data.data;
  },

  async uploadPhoto(file: File, onProgress?: (pct: number) => void): Promise<{ url: string; completion: number }> {
    const formData = new FormData();
    formData.append('photo', file);

    const res = await api.post<{
      success: boolean;
      data: { profilePhoto: { url: string }; completion: number };
    }>('/providers/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });

    return {
      url: res.data.data.profilePhoto.url,
      completion: res.data.data.completion,
    };
  },

  async uploadDocument(
    file: File,
    docType: DocumentType,
    onProgress?: (pct: number) => void
  ): Promise<{ documents: VerificationDocument[]; completion: number }> {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('docType', docType);

    const res = await api.post<{
      success: boolean;
      data: { documents: VerificationDocument[]; completion: number };
    }>('/providers/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });

    return res.data.data;
  },

  async deleteDocument(documentId: string): Promise<{ documents: VerificationDocument[]; completion: number }> {
    const res = await api.delete<{
      success: boolean;
      data: { documents: VerificationDocument[]; completion: number };
    }>(`/providers/documents/${documentId}`);
    return res.data.data;
  },

  async submitApplication() {
    const res = await api.post('/providers/submit');
    return res.data;
  },

  async resubmitApplication() {
    const res = await api.post('/providers/resubmit');
    return res.data;
  },

  async getStatus() {
    const res = await api.get('/providers/status');
    return res.data.data;
  },
};
