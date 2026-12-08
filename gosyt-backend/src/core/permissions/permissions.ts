// Catálogo de permisos.

export const PERMISSIONS = {
  // Auth
  AUTH_ME: 'auth:me',

  // Solicitudes de prueba gratuita
  SOLICITUDES_READ: 'solicitudes:read',
  SOLICITUDES_REVIEW: 'solicitudes:review', // aceptar o rechazar

  // Empresas (owner_gosyt administra la plataforma)
  EMPRESA_READ_GENERAL: 'empresa:read:general',
  EMPRESA_READ_OWN: 'empresa:read:own',       // ver la propia empresa (admin_empresa)
  EMPRESA_UPDATE_OWN: 'empresa:update:own',

  // Planes y suscripciones
  PLANES_MANAGE: 'planes:manage',
  SUSCRIPCIONES_READ: 'suscripciones:read',

  // Empleados (REQ_USU_01, REQ_USU_09)
  EMPLOYEES_CREATE: 'employees:create',
  EMPLOYEES_READ: 'employees:read',
  EMPLOYEES_UPDATE: 'employees:update',
  EMPLOYEES_ROLE_UPDATE: 'employees:role:update',
  EMPLOYEES_DELETE: 'employees:delete',
  EMPLOYEES_IMPORT: 'employees:import',

  // Validación interna de aislamiento multi-tenant (REQ_EMP_01)
  EMPRESA_AISLAMIENTO_VALIDAR: 'empresa:aislamiento:validar',

  // Tareas y Asignaciones
  TAREAS_READ: 'tareas:read',
  TAREAS_CREATE: 'tareas:create',
  TAREAS_UPDATE: 'tareas:update',
  TAREAS_DELETE: 'tareas:delete',
  TAREAS_ASSIGN: 'tareas:assign',
  TAREAS_PAUSAR: 'tareas:pausar',
  TAREAS_REANUDAR: 'tareas:reanudar',
  TAREAS_COMPLETAR: 'tareas:completar',
  TAREAS_FINALIZAR: 'tareas:finalizar',

  // Evidencias
  EVIDENCIAS_READ: 'evidencias:read',
  EVIDENCIAS_CREATE: 'evidencias:create',
  EVIDENCIAS_UPDATE: 'evidencias:update',
  EVIDENCIAS_DELETE: 'evidencias:delete',

  // Solicitudes de Insumos (REQ_INS_01, REQ_INS_02, REQ_INS_03)
  INSUMOS_READ: 'insumos:read',
  INSUMOS_CREATE: 'insumos:create',
  INSUMOS_UPDATE: 'insumos:update',
  INSUMOS_REVIEW: 'insumos:review',
  INSUMOS_DISPATCH: 'insumos:dispatch',

  // Comentarios e Hilos (REQ_COM_01, REQ_COM_02)
  COMENTARIOS_READ: 'comentarios:read',
  COMENTARIOS_CREATE: 'comentarios:create',
  COMENTARIOS_DELETE: 'comentarios:delete',

  // Notificaciones
  NOTIFICACIONES_READ: 'notificaciones:read',
  NOTIFICACIONES_UPDATE: 'notificaciones:update',
} as const;

export type Rol = 'owner_gosyt' | 'admin_empresa' | 'coordinador' | 'tecnico';

const COORDINADOR_PERMISSIONS: string[] = [
  PERMISSIONS.AUTH_ME,
  PERMISSIONS.EMPLOYEES_READ,
  PERMISSIONS.TAREAS_READ,
  PERMISSIONS.TAREAS_CREATE,
  PERMISSIONS.TAREAS_UPDATE,
  PERMISSIONS.TAREAS_DELETE,
  PERMISSIONS.TAREAS_ASSIGN,
  PERMISSIONS.TAREAS_REANUDAR,
  PERMISSIONS.TAREAS_FINALIZAR,
  PERMISSIONS.EVIDENCIAS_READ,
  PERMISSIONS.EVIDENCIAS_DELETE,
  PERMISSIONS.INSUMOS_READ,
  PERMISSIONS.INSUMOS_REVIEW,
  PERMISSIONS.INSUMOS_DISPATCH,
  PERMISSIONS.COMENTARIOS_READ,
  PERMISSIONS.COMENTARIOS_CREATE,
  PERMISSIONS.COMENTARIOS_DELETE,
  PERMISSIONS.NOTIFICACIONES_READ,
  PERMISSIONS.NOTIFICACIONES_UPDATE,
];

const TECNICO_PERMISSIONS: string[] = [
  PERMISSIONS.AUTH_ME,
  PERMISSIONS.TAREAS_READ,
  PERMISSIONS.TAREAS_PAUSAR,
  PERMISSIONS.TAREAS_REANUDAR,
  PERMISSIONS.TAREAS_COMPLETAR,
  PERMISSIONS.EVIDENCIAS_READ,
  PERMISSIONS.EVIDENCIAS_CREATE,
  PERMISSIONS.EVIDENCIAS_UPDATE,
  PERMISSIONS.EVIDENCIAS_DELETE,
  PERMISSIONS.INSUMOS_READ,
  PERMISSIONS.INSUMOS_CREATE,
  PERMISSIONS.INSUMOS_UPDATE,
  PERMISSIONS.COMENTARIOS_READ,
  PERMISSIONS.COMENTARIOS_CREATE,
  PERMISSIONS.COMENTARIOS_DELETE,
  PERMISSIONS.NOTIFICACIONES_READ,
  PERMISSIONS.NOTIFICACIONES_UPDATE,
];

export const ROLE_PERMISSIONS: Record<Rol, string[]> = {
  owner_gosyt: [
    PERMISSIONS.AUTH_ME,
    PERMISSIONS.SOLICITUDES_READ,
    PERMISSIONS.SOLICITUDES_REVIEW,
    PERMISSIONS.EMPRESA_READ_GENERAL,
    PERMISSIONS.PLANES_MANAGE,
    PERMISSIONS.SUSCRIPCIONES_READ,
    PERMISSIONS.NOTIFICACIONES_READ,
    PERMISSIONS.NOTIFICACIONES_UPDATE,
  ],
  admin_empresa: [
    ...COORDINADOR_PERMISSIONS,
    PERMISSIONS.EMPRESA_READ_OWN,
    PERMISSIONS.EMPRESA_UPDATE_OWN,
    PERMISSIONS.SUSCRIPCIONES_READ,
    PERMISSIONS.EMPLOYEES_CREATE,
    PERMISSIONS.EMPLOYEES_READ,
    PERMISSIONS.EMPLOYEES_UPDATE,
    PERMISSIONS.EMPLOYEES_ROLE_UPDATE,
    PERMISSIONS.EMPLOYEES_DELETE,
    PERMISSIONS.EMPLOYEES_IMPORT,
  ],
  coordinador: COORDINADOR_PERMISSIONS,
  tecnico: TECNICO_PERMISSIONS,
};

export function roleHasPermission(rol: Rol, permission: string): boolean {
  return (ROLE_PERMISSIONS[rol] ?? []).includes(permission);
}
