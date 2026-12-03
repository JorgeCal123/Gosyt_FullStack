import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AsignacionTarea, Tarea } from '../tareas/tareas.model';
import { AuthUserContext } from '../tareas/tareas.service';
import { Evidencia } from './evidencias.model';
import { CreateEvidenciaDTO } from './evidencias.dto';

const notificacionesService = new NotificacionesService();

export class EvidenciasService {
  private async verificarTareaYAcceso(tareaId: string, user: AuthUserContext) {
    if (!isUuid(tareaId)) throw new AppError('Tarea no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const tarea = await Tarea.findOne({ where: { id: tareaId, empresa_id: user.empresa_id } });
    if (!tarea) throw new AppError('Tarea no encontrada', 404);

    if (user.rol === 'tecnico') {
      const asignado = await AsignacionTarea.findOne({
        where: { tarea_id: tarea.id, tecnico_id: user.id },
      });
      if (!asignado) {
        throw new AppError('No estás asignado a esta tarea', 403);
      }
    }

    return tarea;
  }

  async listarPorTarea(tareaId: string, user: AuthUserContext) {
    await this.verificarTareaYAcceso(tareaId, user);
    return Evidencia.findAll({
      where: { tarea_id: tareaId, empresa_id: user.empresa_id! },
      include: [{ association: 'tecnico', attributes: ['id', 'nombre', 'apellido', 'correo'] }],
      order: [['createdAt', 'DESC']],
    });
  }

  /**
   * TAR_ACT_05: Registrar evidencia pertenece a un técnico asignado y si la tarea está Pendiente
   * pasa automáticamente a En proceso, generando notificaciones.
   */
  async crear(tareaId: string, data: Partial<CreateEvidenciaDTO>, user: AuthUserContext) {
    const tarea = await this.verificarTareaYAcceso(tareaId, user);

    if (user.rol !== 'tecnico') {
      throw new AppError('Solo un técnico asignado puede registrar evidencias', 403);
    }
    if (tarea.estado === 'Finalizada') {
      throw new AppError('No se pueden registrar evidencias en una tarea finalizada', 409);
    }
    if (!data.ruta_archivo?.trim() || !data.tipo_archivo?.trim()) {
      throw new AppError('ruta_archivo y tipo_archivo son obligatorios', 400);
    }

    return sequelize.transaction(async (t) => {
      const evidencia = await Evidencia.create(
        {
          tarea_id: tarea.id,
          tecnico_id: user.id,
          empresa_id: tarea.empresa_id,
          ruta_archivo: data.ruta_archivo!.trim(),
          tipo_archivo: data.tipo_archivo!.trim(),
          comentario: data.comentario?.trim() ?? null,
        },
        { transaction: t }
      );

      if (tarea.estado === 'Pendiente') {
        await tarea.update({ estado: 'En proceso' }, { transaction: t });

        const asignaciones = await AsignacionTarea.findAll({
          attributes: ['tecnico_id'],
          where: { tarea_id: tarea.id },
          transaction: t,
          raw: true,
        });
        const destinatarios = [tarea.coordinador_id, ...asignaciones.map((a) => a.tecnico_id)];

        await notificacionesService.crearMultiples(
          {
            usuario_ids: destinatarios,
            empresa_id: tarea.empresa_id,
            tarea_id: tarea.id,
            tipo: 'TAREA_EN_PROCESO',
            titulo: 'Tarea iniciada automáticamente',
            mensaje: `La tarea "${tarea.titulo}" pasó a En proceso tras el registro de su primera evidencia.`,
          },
          t
        );
      }

      return { evidencia, tarea_estado: tarea.estado };
    });
  }

  async eliminar(evidenciaId: string, user: AuthUserContext) {
    if (!isUuid(evidenciaId)) throw new AppError('Evidencia no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const evidencia = await Evidencia.findOne({
      where: { id: evidenciaId, empresa_id: user.empresa_id },
    });
    if (!evidencia) throw new AppError('Evidencia no encontrada', 404);

    const tarea = await Tarea.findByPk(evidencia.tarea_id);
    if (tarea?.estado === 'Finalizada') {
      throw new AppError('No se pueden eliminar evidencias de una tarea finalizada', 409);
    }

    if (user.rol === 'tecnico' && evidencia.tecnico_id !== user.id) {
      throw new AppError('Solo puedes eliminar evidencias que hayas registrado tú mismo', 403);
    }

    await evidencia.destroy();
    return { message: 'Evidencia eliminada correctamente' };
  }
}
