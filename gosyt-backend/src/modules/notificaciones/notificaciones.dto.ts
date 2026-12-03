import { TipoNotificacion } from './notificaciones.model';

export interface CreateNotificacionDTO {
  usuario_ids: string[];
  empresa_id: string;
  tarea_id?: string | null;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  clave_evento?: string | null;
}
