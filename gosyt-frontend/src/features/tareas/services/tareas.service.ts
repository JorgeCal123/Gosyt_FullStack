import { apiClient } from '../../../lib/apiClient';
import type { AsignarTecnicosDTO, CreateTareaDTO, PausarTareaDTO, Tarea } from '../types';

export const tareasService = {
  async listar(filtros?: { estado?: string; retrasada?: boolean }): Promise<Tarea[]> {
    const params: Record<string, string> = {};
    if (filtros?.estado) params.estado = filtros.estado;
    if (filtros?.retrasada) params.retrasada = 'true';
    const response = await apiClient.get<Tarea[]>('/tareas', { params });
    return response.data;
  },

  async obtenerPorId(id: string): Promise<Tarea> {
    const response = await apiClient.get<Tarea>(`/tareas/${id}`);
    return response.data;
  },

  async crear(data: CreateTareaDTO): Promise<Tarea> {
    const response = await apiClient.post<Tarea>('/tareas', data);
    return response.data;
  },

  async actualizar(id: string, data: Partial<CreateTareaDTO>): Promise<Tarea> {
    const response = await apiClient.put<Tarea>(`/tareas/${id}`, data);
    return response.data;
  },

  async eliminar(id: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/tareas/${id}`);
    return response.data;
  },

  async asignarTecnicos(id: string, data: AsignarTecnicosDTO): Promise<Tarea> {
    const response = await apiClient.put<Tarea>(`/tareas/${id}/asignaciones`, data);
    return response.data;
  },

  async pausar(id: string, data: PausarTareaDTO): Promise<Tarea> {
    const response = await apiClient.patch<Tarea>(`/tareas/${id}/pausar`, data);
    return response.data;
  },

  async reanudar(id: string): Promise<Tarea> {
    const response = await apiClient.patch<Tarea>(`/tareas/${id}/reanudar`);
    return response.data;
  },

  async completar(id: string): Promise<Tarea> {
    const response = await apiClient.patch<Tarea>(`/tareas/${id}/completar`);
    return response.data;
  },

  async devolver(id: string, motivo?: string): Promise<Tarea> {
    const response = await apiClient.patch<Tarea>(`/tareas/${id}/devolver`, { motivo });
    return response.data;
  },

  async finalizar(id: string): Promise<Tarea> {
    const response = await apiClient.patch<Tarea>(`/tareas/${id}/finalizar`);
    return response.data;
  },
};
