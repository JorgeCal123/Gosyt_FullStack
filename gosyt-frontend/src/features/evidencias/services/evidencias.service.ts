import { apiClient } from '../../../lib/apiClient';
import type { CreateEvidenciaDTO, Evidencia } from '../types';

export const evidenciasService = {
  async listarPorTarea(tareaId: string): Promise<Evidencia[]> {
    const response = await apiClient.get<Evidencia[]>(`/evidencias/tarea/${tareaId}`);
    return response.data;
  },

  async crear(
    tareaId: string,
    data: CreateEvidenciaDTO
  ): Promise<{ evidencia: Evidencia; tarea_estado: string }> {
    const response = await apiClient.post(`/evidencias/tarea/${tareaId}`, data);
    return response.data;
  },

  async eliminar(evidenciaId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/evidencias/${evidenciaId}`);
    return response.data;
  },
};
