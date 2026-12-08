export interface ConteoTareas {
  total: number;
  pendientes: number;
  en_proceso: number;
  pausadas: number;
  completadas: number;
  finalizadas: number;
  retrasadas: number;
}

export interface DashboardOwnerData {
  rol: 'owner_gosyt';
  total_empresas: number;
  empresas_activas: number;
  empresas_por_plan: Record<string, number>;
  ingresos_generados_cop: number;
  solicitudes_pendientes: number;
  solicitudes_rechazadas: number;
}

export interface DashboardAdminData {
  rol: 'admin_empresa';
  empresa: {
    nombre: string;
    correo_contacto: string;
    telefono: string;
    logo_url: string | null;
    estado: string;
    plan: string;
    fecha_vencimiento: string | null;
    dias_restantes: number | null;
  };
  cupos: {
    plan: string;
    limites: { coordinador: number; tecnico: number };
    usados: { coordinador: number; tecnico: number };
    disponibles: { coordinador: number; tecnico: number };
  };
  tareas: ConteoTareas;
}

export interface DashboardCoordinadorData {
  rol: 'coordinador';
  mis_tareas: ConteoTareas;
  solicitudes_insumos_pendientes: number;
  total_evidencias_empresa: number;
}

export interface DashboardTecnicoData {
  rol: 'tecnico';
  mis_tareas: ConteoTareas;
  tareas_como_lider: number;
  evidencias_en_mis_tareas: number;
}

export type DashboardData =
  | DashboardOwnerData
  | DashboardAdminData
  | DashboardCoordinadorData
  | DashboardTecnicoData;
