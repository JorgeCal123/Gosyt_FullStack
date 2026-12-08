import type { Empresa, PlanEmpresa } from '../../empresas/types';

export type Rol = 'owner_gosyt' | 'admin_empresa' | 'coordinador' | 'tecnico';
export type RolEmpleado = 'coordinador' | 'tecnico';
export type EstadoHabilitacion = 'Activo' | 'Inactivo';
export type EstadoCredenciales = 'PENDIENTE_CREACION' | 'CONTRASEÑA_CREADA';

export interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  cedula?: string;
  tipo_documento?: string;
  correo: string;
  telefono: string;
  rol: Rol;
  estado_habilitacion: EstadoHabilitacion;
  estado_credenciales: EstadoCredenciales;
  avatar_url?: string | null;
  mustChangePassword?: boolean;
  empresa_id?: string | null;
  empresa?: Empresa | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResumenCuposEmpresa {
  plan: PlanEmpresa;
  limites: {
    coordinador: number;
    tecnico: number;
  };
  usados: {
    coordinador: number;
    tecnico: number;
  };
  disponibles: {
    coordinador: number;
    tecnico: number;
  };
}

export interface CreateUsuarioDTO {
  nombre: string;
  apellido: string;
  tipo_documento: string;
  cedula: string;
  correo: string;
  telefono: string;
  rol: RolEmpleado;
}

export interface FilaImportacionInput {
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

export type ClasificacionFila = 'valido_con_cupo' | 'valido_sin_cupo' | 'con_error';

export interface FilaValidadaDTO {
  fila_origen: number;
  nombres: string;
  apellidos: string;
  tipo_documento: string;
  documento: string;
  correo: string;
  telefono: string;
  rol: string;
  errores: string[];
  clasificacion: ClasificacionFila;
  seleccionado_sugerido: boolean;
}

export interface ValidacionExcelResponse {
  lote_id: string;
  cupos: ResumenCuposEmpresa;
  resumen: {
    total_filas: number;
    validos_con_cupo: number;
    validos_sin_cupo: number;
    con_errores: number;
  };
  filas: FilaValidadaDTO[];
}

export interface ConfirmarLoteResponse {
  lote_id: string;
  habilitados_pendientes: number;
  guardados_inactivos: number;
  borradores_con_error: number;
  tokens_activacion?: Array<{ correo: string; token_activacion: string }>;
}

export interface BorradorImportacion {
  id: string;
  empresa_id: string;
  lote_id: string;
  fila_origen: number;
  nombres: string;
  apellidos: string;
  tipo_documento: string;
  documento: string;
  correo: string;
  telefono: string;
  rol: string;
  errores: string[];
  createdAt: string;
}
