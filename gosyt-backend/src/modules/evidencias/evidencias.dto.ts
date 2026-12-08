export interface ArchivoInputDTO {
  nombre_original: string;
  nombre_interno?: string;
  tipo_mime?: string;
  extension?: string;
  tamano?: number;
  ruta_url: string;
}

export interface CreateEvidenciaDTO {
  descripcion?: string;
  comentario?: string;
  ruta_archivo?: string;
  tipo_archivo?: string;
  archivos?: ArchivoInputDTO[];
}

export interface UpdateEvidenciaDTO {
  descripcion?: string;
  comentario?: string;
  archivos?: ArchivoInputDTO[];
}
