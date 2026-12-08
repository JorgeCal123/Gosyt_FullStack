import { apiClient, tokenStorage } from '../../../lib/apiClient';
import type { LoginDTO, ActivateDTO, AuthResponse, ActivateResponse } from '../types';
import type { Usuario } from '../../usuarios/types';

export const authService = {
  async login(credentials: LoginDTO): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/login', credentials);
    if (response.data.token) {
      tokenStorage.set(response.data.token);
    }
    return response.data;
  },

  async activate(data: ActivateDTO): Promise<ActivateResponse> {
    const response = await apiClient.post<ActivateResponse>('/auth/activate', data);
    return response.data;
  },

  async getActivationPreview(token: string): Promise<{
    usuario?: {
      nombre: string;
      apellido: string;
      correo: string;
      telefono: string;
      rol: string;
    };
    empresa: {
      nombre: string;
      correo_contacto: string;
      telefono: string;
      estado: string;
      plan: string;
    } | null;
  }> {
    const response = await apiClient.get('/auth/activation-preview', {
      params: { token },
    });
    return response.data;
  },

  async forgotPassword(correo: string): Promise<{ message: string; token_recuperacion?: string }> {
    const response = await apiClient.post('/auth/forgot-password', { correo });
    return response.data;
  },

  async resetPassword(data: ActivateDTO): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>('/auth/reset-password', data);
    return response.data;
  },

  async changePassword(data: {
    password_actual: string;
    nueva_password: string;
    confirmar_password: string;
  }): Promise<{ message: string }> {
    const response = await apiClient.patch<{ message: string }>('/auth/change-password', data);
    return response.data;
  },

  async updateProfile(data: {
    nombre?: string;
    apellido?: string;
    telefono?: string;
    cedula?: string;
    tipo_documento?: string;
    avatar_url?: string | null;
  }): Promise<Usuario> {
    const response = await apiClient.patch<Usuario>('/auth/profile', data);
    return response.data;
  },

  async uploadAvatar(file: File): Promise<Usuario> {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await apiClient.post<Usuario>('/auth/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async getMe(): Promise<Usuario> {
    const response = await apiClient.get<Usuario>('/auth/me');
    return response.data;
  },

  logout(): void {
    tokenStorage.remove();
  },
};
