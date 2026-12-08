import { apiClient } from '../../../lib/apiClient';
import type { ReporteResponse, TipoReporte } from '../types';

export interface FiltrosReporteDTO {
  tipo: TipoReporte;
  desde?: string;
  hasta?: string;
  estado?: string;
}

export const reportesService = {
  async consultar(filtros: FiltrosReporteDTO): Promise<ReporteResponse> {
    const response = await apiClient.get<ReporteResponse>('/reportes', { params: filtros });
    return response.data;
  },

  async exportarExcel(filtros: FiltrosReporteDTO): Promise<Blob> {
    const response = await apiClient.get('/reportes/excel', {
      params: filtros,
      responseType: 'blob',
    });
    return response.data;
  },
};
