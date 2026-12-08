import { apiClient } from '../../../lib/apiClient';
import type { CreateSolicitudInsumoDTO, EstadoInsumo, SolicitudInsumo } from '../types';

export const insumosService = {
  async listarPorTarea(tareaId: string): Promise<SolicitudInsumo[]> {
    const response = await apiClient.get<SolicitudInsumo[]>(`/insumos/tarea/${tareaId}`);
    return response.data;
  },

  async crear(tareaId: string, data: CreateSolicitudInsumoDTO): Promise<SolicitudInsumo> {
    const response = await apiClient.post<SolicitudInsumo>(`/insumos/tarea/${tareaId}`, data);
    return response.data;
  },

  async editarPorLider(
    solicitudId: string,
    data: Partial<CreateSolicitudInsumoDTO>
  ): Promise<SolicitudInsumo> {
    const response = await apiClient.put<SolicitudInsumo>(`/insumos/${solicitudId}`, data);
    return response.data;
  },

  async revisarPorCoordinador(
    solicitudId: string,
    data: {
      accion: 'Aprobar' | 'Rechazar' | 'DevolverPendiente';
      items?: Array<{ item_id: string; cantidad_aprobada: number }>;
      motivo_rechazo?: string;
    }
  ): Promise<SolicitudInsumo> {
    const response = await apiClient.patch<SolicitudInsumo>(
      `/insumos/${solicitudId}/revisar`,
      data
    );
    return response.data;
  },

  async cambiarEstadoDespacho(
    solicitudId: string,
    estado: EstadoInsumo,
    motivo_rechazo?: string
  ): Promise<SolicitudInsumo> {
    const response = await apiClient.patch<SolicitudInsumo>(`/insumos/${solicitudId}/estado`, {
      estado,
      motivo_rechazo,
    });
    return response.data;
  },
};
