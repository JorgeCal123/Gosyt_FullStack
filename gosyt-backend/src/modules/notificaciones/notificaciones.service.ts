import { Transaction, Op } from 'sequelize';
import { Notificacion } from './notificaciones.model';
import { CreateNotificacionDTO } from './notificaciones.dto';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';

export class NotificacionesService {
  async crearMultiples(data: CreateNotificacionDTO, transaction?: Transaction): Promise<void> {
    const destinatarios = [...new Set(data.usuario_ids.filter(Boolean))];
    if (destinatarios.length === 0) return;

    await Notificacion.bulkCreate(
      destinatarios.map((usuario_id) => ({
        usuario_id,
        empresa_id: data.empresa_id,
        tarea_id: data.tarea_id ?? null,
        tipo: data.tipo,
        titulo: data.titulo,
        mensaje: data.mensaje,
        clave_evento: data.clave_evento ?? null,
      })),
      { transaction }
    );
  }

  /**
   * TAR_ACT_11: Notifica vencimiento de tarea sin duplicar por usuario y clave_evento.
   */
  async notificarVencimientoSinDuplicar(
    data: Omit<CreateNotificacionDTO, 'tipo' | 'clave_evento'> & { fecha_limite: Date | string }
  ): Promise<void> {
    const destinatarios = [...new Set(data.usuario_ids.filter(Boolean))];
    if (destinatarios.length === 0 || !data.tarea_id) return;

    const fechaIso = new Date(data.fecha_limite).toISOString();
    const claveEvento = `VENCIMIENTO:${data.tarea_id}:${fechaIso}`;

    const existentes = await Notificacion.findAll({
      attributes: ['usuario_id'],
      where: {
        clave_evento: claveEvento,
        usuario_id: { [Op.in]: destinatarios },
      },
      raw: true,
    });

    const yaNotificados = new Set(existentes.map((n) => n.usuario_id));
    const pendientes = destinatarios.filter((id) => !yaNotificados.has(id));
    if (pendientes.length === 0) return;

    await this.crearMultiples({
      ...data,
      usuario_ids: pendientes,
      tipo: 'TAREA_VENCIDA',
      clave_evento: claveEvento,
    });
  }

  async listarPorUsuario(usuarioId: string, soloNoLeidas = false) {
    return Notificacion.findAll({
      where: {
        usuario_id: usuarioId,
        ...(soloNoLeidas ? { leida: false } : {}),
      },
      order: [['createdAt', 'DESC']],
    });
  }

  async marcarLeida(id: string, usuarioId: string) {
    if (!isUuid(id)) throw new AppError('Notificación no encontrada', 404);
    const notificacion = await Notificacion.findOne({ where: { id, usuario_id: usuarioId } });
    if (!notificacion) throw new AppError('Notificación no encontrada', 404);

    await notificacion.update({ leida: true });
    return notificacion;
  }

  async marcarTodasLeidas(usuarioId: string) {
    await Notificacion.update({ leida: true }, { where: { usuario_id: usuarioId, leida: false } });
    return { message: 'Todas las notificaciones marcadas como leídas' };
  }
}
