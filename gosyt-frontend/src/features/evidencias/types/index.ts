export interface ArchivoEvidencia {
  id: string;
  evidencia_id: string;
  nombre_original: string;
  nombre_interno: string;
  tipo_mime: string;
  extension: string;
  tamano: number;
  ruta_url: string;
  estado: 'Activo' | 'Rechazado';
}

export interface Evidencia {
  id: string;
  tarea_id: string;
  tecnico_id: string;
  empresa_id: string;
  descripcion: string | null;
  ruta_archivo: string | null;
  tipo_archivo: string | null;
  comentario: string | null;
  createdAt: string;
  archivos?: ArchivoEvidencia[];
  tecnico?: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
  };
}
