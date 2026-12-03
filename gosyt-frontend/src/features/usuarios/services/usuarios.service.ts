import { apiClient } from '../../../lib/apiClient';
import type {
  BorradorImportacion,
  ConfirmarLoteResponse,
  CreateUsuarioDTO,
  EstadoHabilitacion,
  FilaImportacionInput,
  ResumenCuposEmpresa,
  RolEmpleado,
  Usuario,
  ValidacionExcelResponse,
} from '../types';

export const usuariosService = {
  async getMe(): Promise<Usuario> {
    const response = await apiClient.get<Usuario>('/auth/me');
    return response.data;
  },

  async obtenerCupos(): Promise<ResumenCuposEmpresa> {
    const response = await apiClient.get<ResumenCuposEmpresa>('/usuarios/cupos');
    return response.data;
  },

  async listar(filtros?: { rol?: string; estado?: string }): Promise<Usuario[]> {
    const response = await apiClient.get<Usuario[]>('/usuarios', { params: filtros });
    return response.data;
  },

  async crearManual(
    data: CreateUsuarioDTO
  ): Promise<{ message: string; usuario: Usuario; token_activacion?: string }> {
    const response = await apiClient.post('/usuarios', data);
    return response.data;
  },

  async cambiarRol(id: string, rol: RolEmpleado): Promise<Usuario> {
    const response = await apiClient.patch<Usuario>(`/usuarios/${id}/rol`, { rol });
    return response.data;
  },

  async cambiarEstado(
    id: string,
    estado_habilitacion: EstadoHabilitacion
  ): Promise<{ message: string; usuario: Usuario; token_activacion?: string }> {
    const response = await apiClient.patch(`/usuarios/${id}/estado`, { estado_habilitacion });
    return response.data;
  },

  async reenviarActivacion(
    id: string
  ): Promise<{ message: string; token_expiracion: string; token_activacion?: string }> {
    const response = await apiClient.post(`/usuarios/${id}/reenviar-activacion`);
    return response.data;
  },

  async habilitarMasivo(usuario_ids: string[]): Promise<{
    message: string;
    habilitados: number;
    tokens_activacion?: Array<{ correo: string; token_activacion: string }>;
  }> {
    const response = await apiClient.post('/usuarios/habilitar-masivo', { usuario_ids });
    return response.data;
  },

  async descargarPlantilla(): Promise<Blob> {
    const response = await apiClient.get('/usuarios/importacion/plantilla', {
      responseType: 'blob',
    });
    return response.data;
  },

  async validarExcel(archivo: File): Promise<ValidacionExcelResponse> {
    const formData = new FormData();
    formData.append('archivo', archivo);
    const response = await apiClient.post<ValidacionExcelResponse>(
      '/usuarios/importacion/validar-excel',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data;
  },

  async revalidarFilas(filas: FilaImportacionInput[]): Promise<ValidacionExcelResponse> {
    const response = await apiClient.post<ValidacionExcelResponse>(
      '/usuarios/importacion/revalidar',
      { filas }
    );
    return response.data;
  },

  async confirmarLote(
    filas: FilaImportacionInput[],
    lote_id?: string
  ): Promise<ConfirmarLoteResponse> {
    const response = await apiClient.post<ConfirmarLoteResponse>(
      '/usuarios/importacion/confirmar-lote',
      { filas, lote_id }
    );
    return response.data;
  },

  async listarBorradores(): Promise<BorradorImportacion[]> {
    const response = await apiClient.get<BorradorImportacion[]>('/usuarios/borradores');
    return response.data;
  },

  async editarBorrador(
    borradorId: string,
    data: Partial<Omit<BorradorImportacion, 'id' | 'errores'>>
  ): Promise<{ borrador: BorradorImportacion; listo_para_promover: boolean }> {
    const response = await apiClient.put(`/usuarios/borradores/${borradorId}`, data);
    return response.data;
  },

  async promoverBorrador(borradorId: string): Promise<{
    usuario: Usuario;
    estado_asignado: string;
    token_activacion?: string | null;
  }> {
    const response = await apiClient.post(`/usuarios/borradores/${borradorId}/promover`);
    return response.data;
  },

  async eliminarBorrador(borradorId: string): Promise<{ message: string }> {
    const response = await apiClient.delete(`/usuarios/borradores/${borradorId}`);
    return response.data;
  },
};
