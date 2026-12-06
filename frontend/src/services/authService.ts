import { api, setCsrfToken } from './api';
import { User } from '@/types';

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

interface AuthResponse {
  success: boolean;
  message?: string;
  data: {
    user: User;
    csrfToken?: string;
  };
}

export const authService = {
  async register(payload: RegisterPayload): Promise<User> {
    const res = await api.post<AuthResponse>('/auth/register', payload);
    setCsrfToken(res.data.data.csrfToken);
    return res.data.data.user;
  },

  async login(payload: LoginPayload): Promise<User> {
    const res = await api.post<AuthResponse>('/auth/login', payload);
    setCsrfToken(res.data.data.csrfToken);
    return res.data.data.user;
  },

  async googleLogin(credential: string): Promise<User> {
    const res = await api.post<AuthResponse>('/auth/google', { credential });
    setCsrfToken(res.data.data.csrfToken);
    return res.data.data.user;
  },

  async forgotPassword(email: string): Promise<{ message: string; smtpConfigured: boolean }> {
    const res = await api.post<{
      success: boolean;
      message: string;
      data?: { smtpConfigured?: boolean };
    }>('/auth/forgot-password', {
      email,
    });
    return {
      message: res.data.message,
      smtpConfigured: res.data.data?.smtpConfigured ?? true,
    };
  },

  async resetPassword(payload: {
    token: string;
    password: string;
    confirmPassword: string;
  }): Promise<string> {
    const res = await api.post<{ success: boolean; message: string }>('/auth/reset-password', payload);
    return res.data.message;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
    setCsrfToken(null);
  },

  async me(): Promise<User> {
    const res = await api.get<AuthResponse>('/auth/me');
    setCsrfToken(res.data.data.csrfToken);
    return res.data.data.user;
  },
};
