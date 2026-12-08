export type EstadoInsumo = 'Pendiente' | 'Aceptado' | 'Enviado' | 'Entregado' | 'Rechazado';

export interface InsumoItem {
  id: string;
  solicitud_id: string;
  nombre_material: string;
  cantidad_solicitada: number;
  cantidad_aprobada: number | null;
  unidad_medida: string;
}

export interface SolicitudInsumo {
  id: string;
  tarea_id: string;
  tecnico_lider_id: string;
  empresa_id: string;
  justificacion: string;
  estado: EstadoInsumo;
  motivo_rechazo: string | null;
  createdAt: string;
  items: InsumoItem[];
  tecnico_lider?: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
  };
}

export interface InsumoItemInputDTO {
  nombre_material: string;
  cantidad_solicitada: number;
  unidad_medida: string;
}

export interface CreateSolicitudInsumoDTO {
  justificacion: string;
  items: InsumoItemInputDTO[];
}
