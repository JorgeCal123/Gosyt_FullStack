import { apiClient } from '../../../lib/apiClient';
import type { Comentario, CreateComentarioDTO } from '../types';

export const comentariosService = {
  async listar(
    tareaId: string,
    filtros?: { entidad_tipo?: string; entidad_id?: string }
  ): Promise<Comentario[]> {
    const response = await apiClient.get<Comentario[]>(`/comentarios/tarea/${tareaId}`, {
      params: filtros,
    });
    return response.data;
  },

  async crear(tareaId: string, data: CreateComentarioDTO): Promise<Comentario> {
    const response = await apiClient.post<Comentario>(`/comentarios/tarea/${tareaId}`, data);
    return response.data;
  },

  async eliminar(comentarioId: string): Promise<{ eliminado_tipo: string; message?: string }> {
    const response = await apiClient.delete(`/comentarios/${comentarioId}`);
    return response.data;
  },
};
