import type { ImpactoDowngrade, Plan } from '../../planes/types';

export type EstadoPago = 'Pendiente' | 'Aprobado' | 'Rechazado';

export interface Pago {
  id: string;
  empresa_id: string | null;
  plan_id: string;
  usuario_id: string | null;
  valor_cop: number;
  estado: EstadoPago;
  referencia_externa: string;
  preferencia_mp_id: string | null;
  init_point: string | null;
  medio_pago: string;
  fecha_confirmacion: string | null;
  createdAt: string;
  plan?: {
    id: string;
    nombre: string;
    precio_cop: number;
    duracion_meses: number;
  };
  empresa?: {
    id: string;
    nombre: string;
    correo_contacto: string;
    plan: string;
  };
}

export interface IniciarSuscripcionResponse {
  requiere_seleccion_downgrade: boolean;
  activado_inmediatamente?: boolean;
  sandbox_real?: boolean;
  impacto?: ImpactoDowngrade;
  pago?: Pago;
  plan?: Plan;
}

export interface CompraPublicaPayload {
  plan_id: string;
  nombre_empresa: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
}

export interface IniciarCompraPublicaResponse {
  sandbox_real: boolean;
  pago: Pago;
  plan: Plan;
}

export interface ConfirmarCompraPublicaResponse {
  pago: Pago;
  empresa: {
    id: string;
    nombre: string;
    correo_contacto: string;
    plan: string;
    trialExpiresAt: string | null;
  } | null;
  admin?: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
  };
  correo_enviado?: boolean;
  token_activacion?: string;
}
