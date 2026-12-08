export type RolEmpleado = 'coordinador' | 'tecnico';

export interface CreateUsuarioDTO {
  nombre: string;
  apellido: string;
  tipo_documento: string;
  cedula: string;
  correo: string;
  telefono: string;
  rol: RolEmpleado;
}

export interface UpdateUsuarioDTO {
  nombre?: string;
  apellido?: string;
  tipo_documento?: string;
  cedula?: string;
  telefono?: string;
  estado_habilitacion?: 'Activo' | 'Inactivo';
  mustChangePassword?: boolean;
}

export interface UpdateRolDTO {
  rol: RolEmpleado;
}

export interface CambiarEstadoUsuarioDTO {
  estado_habilitacion: 'Activo' | 'Inactivo';
}

export interface FilaImportacionInputDTO {
  fila_origen?: number;
  nombres: string;
  apellidos: string;
  tipo_documento: string;
  documento: string;
  correo: string;
  telefono: string;
  rol: string;
  seleccionado?: boolean;
}

export interface ConfirmarLoteDTO {
  lote_id?: string;
  filas: FilaImportacionInputDTO[];
}

export interface UpdateBorradorDTO {
  nombres?: string;
  apellidos?: string;
  tipo_documento?: string;
  documento?: string;
  correo?: string;
  telefono?: string;
  rol?: string;
}

export interface HabilitarMasivoDTO {
  usuario_ids: string[];
}
