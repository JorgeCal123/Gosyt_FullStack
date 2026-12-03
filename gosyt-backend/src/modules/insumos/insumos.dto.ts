import { EstadoInsumo } from './insumos.model';

export interface InsumoItemInputDTO {
  nombre_material: string;
  cantidad_solicitada: number;
  unidad_medida: string;
}

export interface CreateSolicitudInsumoDTO {
  justificacion: string;
  items: InsumoItemInputDTO[];
}

export interface UpdateSolicitudInsumoDTO {
  justificacion?: string;
  items?: InsumoItemInputDTO[];
}

export interface ItemRevisionDTO {
  item_id: string;
  cantidad_aprobada: number;
}

export interface RevisarSolicitudInsumoDTO {
  accion: 'Aprobar' | 'Rechazar' | 'DevolverPendiente';
  items?: ItemRevisionDTO[];
  motivo_rechazo?: string;
}

export interface CambiarEstadoDespachoDTO {
  estado: EstadoInsumo;
  motivo_rechazo?: string;
}
