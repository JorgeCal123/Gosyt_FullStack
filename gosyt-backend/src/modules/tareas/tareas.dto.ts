import { PrioridadTarea, EstadoTarea } from './tareas.model';

export interface CreateTareaDTO {
  titulo: string;
  descripcion?: string;
  prioridad?: PrioridadTarea;
  fecha_limite?: string | Date;
  ubicacion?: string;
}

export interface UpdateTareaDTO extends Partial<CreateTareaDTO> {}

export interface AsignacionItemDTO {
  tecnico_id: string;
  es_lider?: boolean;
}

export interface AsignarTecnicosDTO {
  asignaciones: AsignacionItemDTO[];
}

export interface PausarTareaDTO {
  motivo: string;
}

export interface TareaResponseDTO {
  id: string;
  titulo: string;
  descripcion: string | null;
  prioridad: PrioridadTarea;
  fecha_limite: Date | null;
  ubicacion: string | null;
  estado: EstadoTarea;
  motivo_pausa: string | null;
  coordinador_id: string;
  empresa_id: string;
  retrasada: boolean;
  createdAt: Date;
  updatedAt: Date;
  asignaciones?: unknown[];
  coordinador?: unknown;
}
