import axios, { AxiosError } from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null | undefined) {
  inMemoryCsrfToken = token || null;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  if (isMutating && inMemoryCsrfToken) {
    config.headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }

  return config;
});

export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ error?: { message?: string }; message?: string }>;
    if (axiosErr.response?.data?.error?.message) {
      return axiosErr.response.data.error.message;
    }
    if (axiosErr.response?.data?.message) {
      return axiosErr.response.data.message;
    }
    if (axiosErr.code === 'ECONNABORTED') {
      return 'Request timed out. Please check your connection and try again.';
    }
    if (!axiosErr.response) {
      return 'Unable to reach the ServiceHub server. Please ensure the backend is running.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

/**
 * Resolves a backend API view path (e.g. `/api/admin/providers/.../documents/...`)
 * cleanly against `API_BASE_URL` regardless of whether VITE_API_URL ends with `/api`.
 */
export function resolveApiAssetPath(viewUrl: string): string {
  if (viewUrl.startsWith('/api/')) {
    return viewUrl.slice(4); // Strip `/api` since api.baseURL already ends with `/api`
  }
  return viewUrl;
}
