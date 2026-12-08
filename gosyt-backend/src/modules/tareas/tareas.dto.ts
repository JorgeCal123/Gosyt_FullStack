import { PrioridadTarea, EstadoTarea } from './tareas.model';

export interface CreateTareaDTO {
  titulo: string;
  descripcion: string;
  cliente: string;
  telefono: string;
  prioridad?: PrioridadTarea;
  fecha_limite: string | Date;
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
  duracion_pausa: string;
  pausa_indefinida?: boolean;
  fecha_reanudacion_estimada?: string | Date;
}

export interface DevolverTareaDTO {
  motivo?: string;
}

export interface TareaResponseDTO {
  id: string;
  titulo: string;
  descripcion: string;
  cliente: string;
  telefono: string;
  prioridad: PrioridadTarea;
  fecha_limite: Date;
  ubicacion: string | null;
  estado: EstadoTarea;
  motivo_pausa: string | null;
  duracion_pausa: string | null;
  pausa_indefinida: boolean;
  fecha_reanudacion_estimada: Date | null;
  coordinador_id: string;
  empresa_id: string;
  retrasada: boolean;
  createdAt: Date;
  updatedAt: Date;
  asignaciones?: unknown[];
  coordinador?: unknown;
}
