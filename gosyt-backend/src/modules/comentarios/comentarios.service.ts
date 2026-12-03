import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import { Evidencia } from '../evidencias/evidencias.model';
import { SolicitudInsumo } from '../insumos/insumos.model';
import { AsignacionTarea, Tarea } from '../tareas/tareas.model';
import { AuthUserContext } from '../tareas/tareas.service';
import { Comentario, ENTIDADES_COMENTARIO, EntidadComentario } from './comentarios.model';
import { CreateComentarioDTO } from './comentarios.dto';

export class ComentariosService {
  private async verificarParticipante(tareaId: string, user: AuthUserContext): Promise<Tarea> {
    if (!isUuid(tareaId)) throw new AppError('Tarea no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const tarea = await Tarea.findOne({ where: { id: tareaId, empresa_id: user.empresa_id } });
    if (!tarea) throw new AppError('Tarea no encontrada', 404);

    if (user.rol === 'tecnico') {
      const asignado = await AsignacionTarea.findOne({
        where: { tarea_id: tarea.id, tecnico_id: user.id },
      });
      if (!asignado) {
        throw new AppError('Solo los técnicos asignados a esta tarea pueden participar en el hilo', 403);
      }
    } else if (user.rol !== 'coordinador' && user.rol !== 'admin_empresa') {
      throw new AppError('No tienes acceso a los comentarios de esta tarea', 403);
    }

    return tarea;
  }

  private async verificarEntidadDestino(
    tareaId: string,
    entidadTipo: EntidadComentario,
    entidadId: string
  ) {
    if (!ENTIDADES_COMENTARIO.includes(entidadTipo)) {
      throw new AppError('entidad_tipo debe ser Tarea, Evidencia o Insumo', 400);
    }
    if (!isUuid(entidadId)) throw new AppError('entidad_id no es un UUID válido', 400);

    if (entidadTipo === 'Tarea') {
      if (entidadId !== tareaId) throw new AppError('La entidad no coincide con la tarea', 400);
      return;
    }
    if (entidadTipo === 'Evidencia') {
      const ev = await Evidencia.findOne({ where: { id: entidadId, tarea_id: tareaId } });
      if (!ev) throw new AppError('Evidencia no encontrada en esta tarea', 404);
      return;
    }
    const insumo = await SolicitudInsumo.findOne({ where: { id: entidadId, tarea_id: tareaId } });
    if (!insumo) throw new AppError('Solicitud de insumo no encontrada en esta tarea', 404);
  }

  /**
   * REQ_COM_01: Listar comentarios e hilos sobre Tareas, Evidencias o Insumos.
   * En tareas Finalizadas, se visualizan en modo solo lectura.
   */
  async listar(
    tareaId: string,
    user: AuthUserContext,
    filtros?: { entidad_tipo?: string; entidad_id?: string }
  ) {
    await this.verificarParticipante(tareaId, user);

    if (filtros?.entidad_tipo && !ENTIDADES_COMENTARIO.includes(filtros.entidad_tipo as EntidadComentario)) {
      throw new AppError('entidad_tipo no válido', 400);
    }

    const where: Record<string, unknown> = {
      tarea_id: tareaId,
      empresa_id: user.empresa_id!,
      ...(filtros?.entidad_tipo ? { entidad_tipo: filtros.entidad_tipo } : {}),
      ...(filtros?.entidad_id ? { entidad_id: filtros.entidad_id } : {}),
    };

    return Comentario.findAll({
      where,
      include: [{ association: 'autor', attributes: ['id', 'nombre', 'apellido', 'rol'] }],
      order: [['createdAt', 'ASC']],
    });
  }

  /**
   * REQ_COM_01: Crear comentario o respuesta anidada (comentario_padre_id) con imagen opcional.
   */
  async crear(tareaId: string, data: Partial<CreateComentarioDTO>, user: AuthUserContext) {
    const tarea = await this.verificarParticipante(tareaId, user);

    if (tarea.estado === 'Finalizada') {
      throw new AppError('No se permiten nuevos comentarios en tareas Finalizadas', 409);
    }
    if (!data.comentario?.trim()) {
      throw new AppError('El texto del comentario es obligatorio', 400);
    }

    const entidadTipo: EntidadComentario = data.entidad_tipo ?? 'Tarea';
    const entidadId = data.entidad_id ?? tarea.id;
    await this.verificarEntidadDestino(tarea.id, entidadTipo, entidadId);

    if (data.comentario_padre_id) {
      if (!isUuid(data.comentario_padre_id)) {
        throw new AppError('comentario_padre_id inválido', 400);
      }
      const padre = await Comentario.findOne({
        where: {
          id: data.comentario_padre_id,
          tarea_id: tarea.id,
          entidad_tipo: entidadTipo,
          entidad_id: entidadId,
        },
      });
      if (!padre) throw new AppError('El comentario padre no existe en este hilo', 404);
    }

    return Comentario.create({
      empresa_id: tarea.empresa_id,
      tarea_id: tarea.id,
      usuario_id: user.id,
      entidad_tipo: entidadTipo,
      entidad_id: entidadId,
      comentario_padre_id: data.comentario_padre_id ?? null,
      comentario: data.comentario.trim(),
      imagen_adjunta: data.imagen_adjunta?.trim() ?? null,
    });
  }

  /**
   * REQ_COM_02: Borrado físico si no tiene respuestas; borrado lógico ("Comentario eliminado")
   * si tiene respuestas, conservando intactas las respuestas inferiores.
   */
  async eliminar(comentarioId: string, user: AuthUserContext) {
    if (!isUuid(comentarioId)) throw new AppError('Comentario no encontrado', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const comentario = await Comentario.findOne({
      where: { id: comentarioId, empresa_id: user.empresa_id },
    });
    if (!comentario) throw new AppError('Comentario no encontrado', 404);

    const tarea = await Tarea.findByPk(comentario.tarea_id);
    if (tarea?.estado === 'Finalizada') {
      throw new AppError('No se pueden eliminar comentarios en tareas Finalizadas', 409);
    }

    if (comentario.usuario_id !== user.id) {
      throw new AppError('Solo el autor puede eliminar su propio comentario', 403);
    }

    const cantidadRespuestas = await Comentario.count({
      where: { comentario_padre_id: comentario.id },
    });

    if (cantidadRespuestas === 0) {
      await comentario.destroy();
      return { eliminado_tipo: 'fisico', message: 'Comentario eliminado definitivamente' };
    }

    await comentario.update({
      comentario: 'Comentario eliminado',
      imagen_adjunta: null,
      eliminado: true,
    });

    return { eliminado_tipo: 'logico', comentario };
  }
}
