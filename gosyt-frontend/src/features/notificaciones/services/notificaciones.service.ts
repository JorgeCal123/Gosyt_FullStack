import { apiClient } from '../../../lib/apiClient';
import type { Notificacion } from '../types';

export const notificacionesService = {
  async listar(soloNoLeidas = false): Promise<Notificacion[]> {
    const response = await apiClient.get<Notificacion[]>('/notificaciones', {
      params: soloNoLeidas ? { no_leidas: 'true' } : {},
    });
    return response.data;
  },

  async marcarLeida(id: string): Promise<Notificacion> {
    const response = await apiClient.patch<Notificacion>(`/notificaciones/${id}/leer`);
    return response.data;
  },

  async marcarTodasLeidas(): Promise<{ message: string }> {
    const response = await apiClient.patch<{ message: string }>('/notificaciones/leer-todas');
    return response.data;
  },
};
