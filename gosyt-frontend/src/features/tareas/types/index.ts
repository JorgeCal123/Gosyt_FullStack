export type EstadoTarea = 'Pendiente' | 'En proceso' | 'Pausada' | 'Completada' | 'Finalizada';
export type PrioridadTarea = 'Baja' | 'Media' | 'Alta' | 'Urgente';

export interface AsignacionTarea {
  id: string;
  tarea_id: string;
  tecnico_id: string;
  es_lider: boolean;
  tecnico?: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
    rol: string;
  };
}

export interface Tarea {
  id: string;
  titulo: string;
  descripcion: string;
  cliente: string;
  telefono: string;
  prioridad: PrioridadTarea;
  fecha_limite: string;
  ubicacion: string | null;
  estado: EstadoTarea;
  motivo_pausa: string | null;
  duracion_pausa: string | null;
  pausa_indefinida: boolean;
  fecha_reanudacion_estimada: string | null;
  coordinador_id: string;
  empresa_id: string;
  retrasada: boolean;
  createdAt: string;
  updatedAt: string;
  coordinador?: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
    rol: string;
  };
  asignaciones?: AsignacionTarea[];
}

export interface CreateTareaDTO {
  titulo: string;
  descripcion: string;
  cliente: string;
  telefono: string;
  prioridad?: PrioridadTarea;
  fecha_limite: string;
  ubicacion?: string;
}

export interface AsignarTecnicosDTO {
  asignaciones: Array<{ tecnico_id: string; es_lider: boolean }>;
}

export interface PausarTareaDTO {
  motivo: string;
  duracion_pausa: string;
  pausa_indefinida: boolean;
  fecha_reanudacion_estimada?: string;
}
