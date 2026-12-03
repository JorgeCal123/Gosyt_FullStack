export interface Evidencia {
  id: string;
  tarea_id: string;
  tecnico_id: string;
  empresa_id: string;
  ruta_archivo: string;
  tipo_archivo: string;
  comentario: string | null;
  createdAt: string;
  tecnico?: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
  };
}

export interface CreateEvidenciaDTO {
  ruta_archivo: string;
  tipo_archivo: string;
  comentario?: string;
}
