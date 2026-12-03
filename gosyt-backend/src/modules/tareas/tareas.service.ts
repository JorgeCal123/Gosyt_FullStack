import { Op } from 'sequelize';
import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import { Usuario } from '../usuarios/usuarios.model';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import {
  AsignacionTarea,
  ESTADOS_TAREA,
  EstadoTarea,
  PRIORIDADES_TAREA,
  Tarea,
} from './tareas.model';
import { AsignarTecnicosDTO, CreateTareaDTO, UpdateTareaDTO } from './tareas.dto';

export interface AuthUserContext {
  id: string;
  rol: string;
  empresa_id: string | null;
}

const notificacionesService = new NotificacionesService();

/**
 * REQ_TAR_05: Retrasada es una condición calculada dinámicamente:
 * fecha_actual > fecha_limite AND estado != 'Finalizada'
 */
export function calcularEstaRetrasada(tarea: Pick<Tarea, 'fecha_limite' | 'estado'>): boolean {
  if (!tarea.fecha_limite || tarea.estado === 'Finalizada') return false;
  return new Date() > new Date(tarea.fecha_limite);
}

export class TareasService {
  private formatearTarea(tarea: Tarea) {
    const json = tarea.toJSON();
    return {
      ...json,
      retrasada: calcularEstaRetrasada(tarea),
    };
  }

  private async getDestinatariosTarea(tarea: Tarea): Promise<string[]> {
    const asignaciones = await AsignacionTarea.findAll({
      attributes: ['tecnico_id'],
      where: { tarea_id: tarea.id },
      raw: true,
    });
    return [tarea.coordinador_id, ...asignaciones.map((a) => a.tecnico_id)];
  }

  private async obtenerTareaConAcceso(tareaId: string, user: AuthUserContext): Promise<Tarea> {
    if (!isUuid(tareaId)) throw new AppError('Tarea no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const tarea = await Tarea.findOne({
      where: { id: tareaId, empresa_id: user.empresa_id },
      include: [
        { association: 'coordinador', attributes: ['id', 'nombre', 'apellido', 'correo', 'rol'] },
        {
          association: 'asignaciones',
          include: [{ association: 'tecnico', attributes: ['id', 'nombre', 'apellido', 'correo', 'rol'] }],
        },
      ],
    });

    if (!tarea) throw new AppError('Tarea no encontrada', 404);

    if (user.rol === 'tecnico') {
      const asignado = await AsignacionTarea.findOne({
        where: { tarea_id: tarea.id, tecnico_id: user.id },
      });
      if (!asignado) {
        throw new AppError('No tienes acceso a esta tarea porque no estás asignado', 403);
      }
    }

    return tarea;
  }

  /**
   * TAR_ACT_11: Notifica vencimiento para tareas no finalizadas cuya fecha_limite ya pasó.
   */
  private async verificarYNotificarVencimientos(tareas: Tarea[]): Promise<void> {
    for (const tarea of tareas) {
      if (calcularEstaRetrasada(tarea) && tarea.fecha_limite) {
        const destinatarios = await this.getDestinatariosTarea(tarea);
        await notificacionesService.notificarVencimientoSinDuplicar({
          usuario_ids: destinatarios,
          empresa_id: tarea.empresa_id,
          tarea_id: tarea.id,
          fecha_limite: tarea.fecha_limite,
          titulo: 'Tarea vencida',
          mensaje: `La tarea "${tarea.titulo}" ha superado su fecha límite.`,
        });
      }
    }
  }

  async listar(user: AuthUserContext, filtros?: { estado?: string; retrasada?: string }) {
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    if (filtros?.estado && !ESTADOS_TAREA.includes(filtros.estado as EstadoTarea)) {
      throw new AppError('Estado de tarea no válido', 400);
    }

    let tareaIdsTecnico: string[] | undefined;
    if (user.rol === 'tecnico') {
      const asignaciones = await AsignacionTarea.findAll({
        attributes: ['tarea_id'],
        where: { tecnico_id: user.id },
        raw: true,
      });
      tareaIdsTecnico = asignaciones.map((a) => a.tarea_id);
      if (tareaIdsTecnico.length === 0) return [];
    }

    const where: Record<string, unknown> = {
      empresa_id: user.empresa_id,
      ...(filtros?.estado ? { estado: filtros.estado } : {}),
      ...(tareaIdsTecnico ? { id: { [Op.in]: tareaIdsTecnico } } : {}),
    };

    const tareas = await Tarea.findAll({
      where,
      include: [
        { association: 'coordinador', attributes: ['id', 'nombre', 'apellido', 'correo', 'rol'] },
        {
          association: 'asignaciones',
          include: [{ association: 'tecnico', attributes: ['id', 'nombre', 'apellido', 'correo', 'rol'] }],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    await this.verificarYNotificarVencimientos(tareas);

    const formateadas = tareas.map((t) => this.formatearTarea(t));
    if (filtros?.retrasada === 'true') {
      return formateadas.filter((t) => t.retrasada);
    }
    if (filtros?.retrasada === 'false') {
      return formateadas.filter((t) => !t.retrasada);
    }

    return formateadas;
  }

  async obtenerPorId(id: string, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(id, user);
    await this.verificarYNotificarVencimientos([tarea]);
    return this.formatearTarea(tarea);
  }

  async crear(data: Partial<CreateTareaDTO>, user: AuthUserContext) {
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);
    if (!data.titulo || !data.titulo.trim()) {
      throw new AppError('El título de la tarea es obligatorio', 400);
    }
    if (data.prioridad && !PRIORIDADES_TAREA.includes(data.prioridad)) {
      throw new AppError('Prioridad no válida', 400);
    }

    const tarea = await Tarea.create({
      titulo: data.titulo.trim(),
      descripcion: data.descripcion?.trim() ?? null,
      prioridad: data.prioridad ?? 'Media',
      fecha_limite: data.fecha_limite ? new Date(data.fecha_limite) : null,
      ubicacion: data.ubicacion?.trim() ?? null,
      estado: 'Pendiente',
      coordinador_id: user.id,
      empresa_id: user.empresa_id,
    });

    return this.formatearTarea(tarea);
  }

  async actualizar(id: string, data: UpdateTareaDTO, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(id, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('Una tarea finalizada no permite modificaciones', 409);
    }
    if (data.prioridad && !PRIORIDADES_TAREA.includes(data.prioridad)) {
      throw new AppError('Prioridad no válida', 400);
    }

    await tarea.update({
      ...(data.titulo !== undefined && { titulo: data.titulo.trim() }),
      ...(data.descripcion !== undefined && { descripcion: data.descripcion?.trim() ?? null }),
      ...(data.prioridad !== undefined && { prioridad: data.prioridad }),
      ...(data.fecha_limite !== undefined && {
        fecha_limite: data.fecha_limite ? new Date(data.fecha_limite) : null,
      }),
      ...(data.ubicacion !== undefined && { ubicacion: data.ubicacion?.trim() ?? null }),
    });

    return this.formatearTarea(tarea);
  }

  async eliminar(id: string, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(id, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('Una tarea finalizada no puede eliminarse', 409);
    }
    await tarea.destroy();
    return { message: 'Tarea eliminada correctamente' };
  }

  async asignarTecnicos(tareaId: string, data: Partial<AsignarTecnicosDTO>, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(tareaId, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('No se pueden modificar asignaciones en una tarea finalizada', 409);
    }

    const asignaciones = data.asignaciones ?? [];
    if (!Array.isArray(asignaciones)) {
      throw new AppError('El campo asignaciones debe ser una lista', 400);
    }

    const tecnicoIds = asignaciones.map((a) => a.tecnico_id);
    if (new Set(tecnicoIds).size !== tecnicoIds.length) {
      throw new AppError('No se pueden repetir técnicos en la misma tarea', 400);
    }

    const lideres = asignaciones.filter((a) => a.es_lider);
    if (asignaciones.length > 0 && lideres.length !== 1) {
      throw new AppError('Debe existir exactamente un técnico líder cuando hay técnicos asignados', 400);
    }

    if (tecnicoIds.length > 0) {
      const tecnicos = await Usuario.findAll({
        where: {
          id: { [Op.in]: tecnicoIds },
          empresa_id: user.empresa_id!,
          rol: 'tecnico',
          estado_habilitacion: 'Activo',
        },
      });
      if (tecnicos.length !== tecnicoIds.length) {
        throw new AppError(
          'Uno o más usuarios no son técnicos activos pertenecientes a tu empresa',
          400
        );
      }
    }

    await sequelize.transaction(async (t) => {
      await AsignacionTarea.destroy({ where: { tarea_id: tarea.id }, transaction: t });

      if (asignaciones.length > 0) {
        await AsignacionTarea.bulkCreate(
          asignaciones.map((a) => ({
            tarea_id: tarea.id,
            tecnico_id: a.tecnico_id,
            es_lider: Boolean(a.es_lider),
          })),
          { transaction: t }
        );

        await notificacionesService.crearMultiples(
          {
            usuario_ids: tecnicoIds,
            empresa_id: tarea.empresa_id,
            tarea_id: tarea.id,
            tipo: 'TAREA_ASIGNADA',
            titulo: 'Nueva tarea asignada',
            mensaje: `Has sido asignado a la tarea "${tarea.titulo}".`,
          },
          t
        );
      }
    });

    return this.obtenerPorId(tarea.id, user);
  }

  /**
   * TAR_ACT_06: Pausar tarea (solo técnico líder de esa tarea, estado En proceso, motivo obligatorio).
   */
  async pausar(tareaId: string, motivo: string | undefined, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(tareaId, user);

    if (user.rol !== 'tecnico') {
      throw new AppError('Solo el técnico líder asignado puede pausar la tarea', 403);
    }
    const asignacionLider = await AsignacionTarea.findOne({
      where: { tarea_id: tarea.id, tecnico_id: user.id, es_lider: true },
    });
    if (!asignacionLider) {
      throw new AppError('Solo el técnico líder de esta tarea puede pausarla', 403);
    }

    if (tarea.estado !== 'En proceso') {
      throw new AppError('Solo se puede pausar una tarea que esté En proceso', 409);
    }
    if (!motivo || !motivo.trim()) {
      throw new AppError('Debes proporcionar un motivo obligatorio para pausar la tarea', 400);
    }

    await tarea.update({ estado: 'Pausada', motivo_pausa: motivo.trim() });

    const destinatarios = await this.getDestinatariosTarea(tarea);
    await notificacionesService.crearMultiples({
      usuario_ids: destinatarios,
      empresa_id: tarea.empresa_id,
      tarea_id: tarea.id,
      tipo: 'TAREA_PAUSADA',
      titulo: 'Tarea pausada',
      mensaje: `La tarea "${tarea.titulo}" fue pausada. Motivo: ${motivo.trim()}`,
    });

    return this.formatearTarea(tarea);
  }

  /**
   * TAR_ACT_07: Reanudar tarea (técnico líder, coordinador o admin_empresa; estado Pausada -> En proceso).
   */
  async reanudar(tareaId: string, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(tareaId, user);

    if (user.rol === 'tecnico') {
      const asignacionLider = await AsignacionTarea.findOne({
        where: { tarea_id: tarea.id, tecnico_id: user.id, es_lider: true },
      });
      if (!asignacionLider) {
        throw new AppError('Solo el técnico líder puede reanudar la tarea', 403);
      }
    } else if (user.rol !== 'coordinador' && user.rol !== 'admin_empresa') {
      throw new AppError('No tienes permisos para reanudar esta tarea', 403);
    }

    if (tarea.estado !== 'Pausada') {
      throw new AppError('Solo se puede reanudar una tarea que esté Pausada', 409);
    }

    await tarea.update({ estado: 'En proceso', motivo_pausa: null });

    const destinatarios = await this.getDestinatariosTarea(tarea);
    await notificacionesService.crearMultiples({
      usuario_ids: destinatarios,
      empresa_id: tarea.empresa_id,
      tarea_id: tarea.id,
      tipo: 'TAREA_REANUDADA',
      titulo: 'Tarea reanudada',
      mensaje: `La tarea "${tarea.titulo}" ha pasado nuevamente a En proceso.`,
    });

    return this.formatearTarea(tarea);
  }

  /**
   * TAR_ACT_08: Marcar tarea como Completada (solo técnico líder).
   */
  async completar(tareaId: string, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(tareaId, user);

    if (user.rol !== 'tecnico') {
      throw new AppError('Solo el técnico líder puede marcar la tarea como Completada', 403);
    }
    const asignacionLider = await AsignacionTarea.findOne({
      where: { tarea_id: tarea.id, tecnico_id: user.id, es_lider: true },
    });
    if (!asignacionLider) {
      throw new AppError('Solo el técnico líder de esta tarea puede completarla', 403);
    }

    if (tarea.estado !== 'En proceso' && tarea.estado !== 'Pausada') {
      throw new AppError(
        'La tarea debe estar en un estado operativo válido (En proceso o Pausada) para completarse',
        409
      );
    }

    await tarea.update({ estado: 'Completada', motivo_pausa: null });

    const destinatarios = await this.getDestinatariosTarea(tarea);
    await notificacionesService.crearMultiples({
      usuario_ids: destinatarios,
      empresa_id: tarea.empresa_id,
      tarea_id: tarea.id,
      tipo: 'TAREA_COMPLETADA',
      titulo: 'Tarea completada',
      mensaje: `El técnico líder confirmó la finalización operativa de "${tarea.titulo}".`,
    });

    return this.formatearTarea(tarea);
  }

  /**
   * TAR_ACT_09: Finalizar tarea (coordinador o admin_empresa; Completada -> Finalizada).
   */
  async finalizar(tareaId: string, user: AuthUserContext) {
    const tarea = await this.obtenerTareaConAcceso(tareaId, user);

    if (user.rol !== 'coordinador' && user.rol !== 'admin_empresa') {
      throw new AppError('Solo un coordinador o administrador puede finalizar la tarea', 403);
    }
    if (tarea.estado !== 'Completada') {
      throw new AppError('La tarea debe encontrarse Completada antes de finalizarse', 409);
    }

    await tarea.update({ estado: 'Finalizada' });

    const destinatarios = await this.getDestinatariosTarea(tarea);
    await notificacionesService.crearMultiples({
      usuario_ids: destinatarios,
      empresa_id: tarea.empresa_id,
      tarea_id: tarea.id,
      tipo: 'TAREA_FINALIZADA',
      titulo: 'Tarea finalizada',
      mensaje: `La tarea "${tarea.titulo}" ha sido cerrada definitivamente.`,
    });

    return this.formatearTarea(tarea);
  }
}
