import { apiClient } from '../../../lib/apiClient';
import type { Evidencia } from '../types';

export const evidenciasService = {
  async listarPorTarea(tareaId: string): Promise<Evidencia[]> {
    const response = await apiClient.get<Evidencia[]>(`/evidencias/tarea/${tareaId}`);
    return response.data;
  },

  async crear(
    tareaId: string,
    payload: { descripcion?: string; files?: File[] }
  ): Promise<{
    evidencia: Evidencia;
    tarea_estado: string;
    archivos_rechazados?: Array<{ nombre: string; motivo: string }>;
  }> {
    const formData = new FormData();
    if (payload.descripcion) formData.append('descripcion', payload.descripcion);
    (payload.files ?? []).forEach((file) => formData.append('archivos', file));

    const response = await apiClient.post(`/evidencias/tarea/${tareaId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async actualizar(
    evidenciaId: string,
    payload: { descripcion?: string; files?: File[] }
  ): Promise<{
    evidencia: Evidencia;
    archivos_rechazados?: Array<{ nombre: string; motivo: string }>;
  }> {
    const formData = new FormData();
    if (payload.descripcion !== undefined) formData.append('descripcion', payload.descripcion);
    (payload.files ?? []).forEach((file) => formData.append('archivos', file));

    const response = await apiClient.put(`/evidencias/${evidenciaId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async eliminar(evidenciaId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/evidencias/${evidenciaId}`);
    return response.data;
  },
};
