import { apiClient } from '../../../lib/apiClient';
import type { ImpactoDowngrade, Plan } from '../types';

export const planesService = {
  async listarPublicos(): Promise<Plan[]> {
    const response = await apiClient.get<Plan[]>('/planes/publicos');
    return response.data;
  },

  async listar(): Promise<Plan[]> {
    const response = await apiClient.get<Plan[]>('/planes');
    return response.data;
  },

  async crear(data: Omit<Plan, 'id'>): Promise<Plan> {
    const response = await apiClient.post<Plan>('/planes', data);
    return response.data;
  },

  async actualizar(id: string, data: Partial<Omit<Plan, 'id'>>): Promise<Plan> {
    const response = await apiClient.put<Plan>(`/planes/${id}`, data);
    return response.data;
  },

  async verificarDowngrade(planId: string): Promise<ImpactoDowngrade> {
    const response = await apiClient.get<ImpactoDowngrade>(
      `/planes/${planId}/impacto-downgrade`
    );
    return response.data;
  },
};
