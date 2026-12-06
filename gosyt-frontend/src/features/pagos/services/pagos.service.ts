import { apiClient } from '../../../lib/apiClient';
import type {
  CompraPublicaPayload,
  ConfirmarCompraPublicaResponse,
  IniciarCompraPublicaResponse,
  IniciarSuscripcionResponse,
  Pago,
} from '../types';

export const pagosService = {
  async listar(): Promise<Pago[]> {
    const response = await apiClient.get<Pago[]>('/pagos');
    return response.data;
  },

  async iniciarSuscripcion(
    plan_id: string,
    usuarios_mantener_ids?: string[]
  ): Promise<IniciarSuscripcionResponse> {
    const response = await apiClient.post<IniciarSuscripcionResponse>('/pagos/iniciar', {
      plan_id,
      usuarios_mantener_ids,
    });
    return response.data;
  },

  async confirmar(
    pagoId: string,
    resultado: 'Aprobado' | 'Rechazado',
    usuarios_mantener_ids?: string[]
  ): Promise<{ pago: Pago; empresa: unknown }> {
    const response = await apiClient.post(`/pagos/${pagoId}/confirmar`, {
      resultado,
      usuarios_mantener_ids,
    });
    return response.data;
  },

  async iniciarCompraPublica(
    payload: CompraPublicaPayload
  ): Promise<IniciarCompraPublicaResponse> {
    const response = await apiClient.post<IniciarCompraPublicaResponse>(
      '/pagos/compra-publica/iniciar',
      payload
    );
    return response.data;
  },

  async confirmarCompraPublica(
    pagoId: string,
    resultado: 'Aprobado' | 'Rechazado'
  ): Promise<ConfirmarCompraPublicaResponse> {
    const response = await apiClient.post<ConfirmarCompraPublicaResponse>(
      `/pagos/compra-publica/${pagoId}/confirmar`,
      { resultado }
    );
    return response.data;
  },
};
