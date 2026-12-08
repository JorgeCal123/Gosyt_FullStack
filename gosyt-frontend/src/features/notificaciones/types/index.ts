export interface Notificacion {
  id: string;
  usuario_id: string;
  empresa_id: string;
  tarea_id?: string | null;
  tipo: string;
  titulo: string;
  mensaje: string;
  leida: boolean;
  createdAt: string;
}
