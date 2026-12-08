export type EntidadComentario = 'Tarea' | 'Evidencia' | 'Insumo';

export interface Comentario {
  id: string;
  empresa_id: string;
  tarea_id: string;
  usuario_id: string;
  entidad_tipo: EntidadComentario;
  entidad_id: string;
  comentario_padre_id: string | null;
  comentario: string;
  imagen_adjunta: string | null;
  eliminado: boolean;
  createdAt: string;
  autor?: {
    id: string;
    nombre: string;
    apellido: string;
    rol: string;
  };
}

export interface CreateComentarioDTO {
  entidad_tipo: EntidadComentario;
  entidad_id: string;
  comentario: string;
  comentario_padre_id?: string | null;
  imagen_adjunta?: string | null;
}
