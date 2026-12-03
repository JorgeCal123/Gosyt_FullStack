import { EntidadComentario } from './comentarios.model';

export interface CreateComentarioDTO {
  entidad_tipo: EntidadComentario;
  entidad_id: string;
  comentario: string;
  comentario_padre_id?: string | null;
  imagen_adjunta?: string | null;
}
