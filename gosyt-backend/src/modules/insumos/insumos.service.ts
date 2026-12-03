import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AsignacionTarea, Tarea } from '../tareas/tareas.model';
import { AuthUserContext } from '../tareas/tareas.service';
import { EstadoInsumo, InsumoItem, SolicitudInsumo } from './insumos.model';
import {
  CambiarEstadoDespachoDTO,
  CreateSolicitudInsumoDTO,
  InsumoItemInputDTO,
  RevisarSolicitudInsumoDTO,
  UpdateSolicitudInsumoDTO,
} from './insumos.dto';

const notificacionesService = new NotificacionesService();

const TRANSICIONES_DESPACHO: Record<EstadoInsumo, EstadoInsumo[]> = {
  Pendiente: ['Aceptado', 'Rechazado'],
  Aceptado: ['Enviado', 'Pendiente', 'Rechazado'],
  Enviado: ['Entregado', 'Rechazado'],
  Entregado: [],
  Rechazado: ['Pendiente'],
};

export class InsumosService {
  private validarItemsEntrada(items?: InsumoItemInputDTO[]) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError('Debes incluir al menos un material o insumo en la solicitud', 400);
    }

    for (const item of items) {
      if (!item.nombre_material?.trim()) {
        throw new AppError('El nombre_material de cada ítem es obligatorio', 400);
      }
      if (!item.unidad_medida?.trim()) {
        throw new AppError('La unidad_medida de cada ítem es obligatoria', 400);
      }
      if (typeof item.cantidad_solicitada !== 'number' || item.cantidad_solicitada <= 0) {
        throw new AppError('La cantidad_solicitada debe ser un número mayor que 0', 400);
      }
    }
  }

  private async verificarTecnicoLider(tareaId: string, user: AuthUserContext): Promise<Tarea> {
    if (!isUuid(tareaId)) throw new AppError('Tarea no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const tarea = await Tarea.findOne({ where: { id: tareaId, empresa_id: user.empresa_id } });
    if (!tarea) throw new AppError('Tarea no encontrada', 404);

    if (user.rol !== 'tecnico') {
      throw new AppError('Solo el técnico líder asignado puede gestionar esta solicitud de insumos', 403);
    }

    const esLider = await AsignacionTarea.findOne({
      where: { tarea_id: tarea.id, tecnico_id: user.id, es_lider: true },
    });
    if (!esLider) {
      throw new AppError('Solo el técnico líder de la tarea puede realizar esta acción', 403);
    }

    return tarea;
  }

  async listarPorTarea(tareaId: string, user: AuthUserContext) {
    if (!isUuid(tareaId)) throw new AppError('Tarea no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const tarea = await Tarea.findOne({ where: { id: tareaId, empresa_id: user.empresa_id } });
    if (!tarea) throw new AppError('Tarea no encontrada', 404);

    if (user.rol === 'tecnico') {
      const asignado = await AsignacionTarea.findOne({
        where: { tarea_id: tarea.id, tecnico_id: user.id },
      });
      if (!asignado) throw new AppError('No estás asignado a esta tarea', 403);
    }

    return SolicitudInsumo.findAll({
      where: { tarea_id: tarea.id, empresa_id: user.empresa_id },
      include: [
        { association: 'items' },
        { association: 'tecnico_lider', attributes: ['id', 'nombre', 'apellido', 'correo'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  /**
   * REQ_INS_01: Creación de solicitud con múltiples ítems por Técnico Líder.
   */
  async crear(tareaId: string, data: Partial<CreateSolicitudInsumoDTO>, user: AuthUserContext) {
    const tarea = await this.verificarTecnicoLider(tareaId, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('No se pueden solicitar insumos para una tarea finalizada', 409);
    }
    if (!data.justificacion?.trim()) {
      throw new AppError('La justificación de uso es obligatoria', 400);
    }
    this.validarItemsEntrada(data.items);

    const solicitudCreada = await sequelize.transaction(async (t) => {
      const solicitud = await SolicitudInsumo.create(
        {
          tarea_id: tarea.id,
          tecnico_lider_id: user.id,
          empresa_id: tarea.empresa_id,
          justificacion: data.justificacion!.trim(),
          estado: 'Pendiente',
        },
        { transaction: t }
      );

      await InsumoItem.bulkCreate(
        data.items!.map((item) => ({
          solicitud_id: solicitud.id,
          nombre_material: item.nombre_material.trim(),
          cantidad_solicitada: item.cantidad_solicitada,
          unidad_medida: item.unidad_medida.trim(),
        })),
        { transaction: t }
      );

      await notificacionesService.crearMultiples(
        {
          usuario_ids: [tarea.coordinador_id],
          empresa_id: tarea.empresa_id,
          tarea_id: tarea.id,
          tipo: 'INSUMO_SOLICITADO',
          titulo: 'Nueva solicitud de insumos',
          mensaje: `El técnico líder solicitó insumos para la tarea "${tarea.titulo}".`,
        },
        t
      );

      return solicitud;
    });

    return SolicitudInsumo.findByPk(solicitudCreada.id, { include: [{ association: 'items' }] });
  }

  /**
   * REQ_INS_01: Edición por Técnico Líder permitida únicamente mientras esté en estado Pendiente.
   */
  async editarPorLider(
    solicitudId: string,
    data: Partial<UpdateSolicitudInsumoDTO>,
    user: AuthUserContext
  ) {
    if (!isUuid(solicitudId)) throw new AppError('Solicitud de insumos no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const solicitud = await SolicitudInsumo.findOne({
      where: { id: solicitudId, empresa_id: user.empresa_id },
    });
    if (!solicitud) throw new AppError('Solicitud de insumos no encontrada', 404);

    const tarea = await this.verificarTecnicoLider(solicitud.tarea_id, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('La tarea está finalizada y no permite modificaciones', 409);
    }
    if (solicitud.estado !== 'Pendiente') {
      throw new AppError('Solo puedes editar la solicitud mientras se encuentre en estado Pendiente', 409);
    }

    if (data.items !== undefined) {
      this.validarItemsEntrada(data.items);
    }
    if (data.justificacion !== undefined && !data.justificacion.trim()) {
      throw new AppError('La justificación no puede quedar vacía', 400);
    }

    await sequelize.transaction(async (t) => {
      if (data.justificacion !== undefined) {
        await solicitud.update({ justificacion: data.justificacion.trim() }, { transaction: t });
      }

      if (data.items !== undefined) {
        await InsumoItem.destroy({ where: { solicitud_id: solicitud.id }, transaction: t });
        await InsumoItem.bulkCreate(
          data.items.map((item) => ({
            solicitud_id: solicitud.id,
            nombre_material: item.nombre_material.trim(),
            cantidad_solicitada: item.cantidad_solicitada,
            unidad_medida: item.unidad_medida.trim(),
          })),
          { transaction: t }
        );
      }
    });

    return SolicitudInsumo.findByPk(solicitud.id, { include: [{ association: 'items' }] });
  }

  /**
   * REQ_INS_02: Aprobación, ajuste de cantidades sin borrar cantidad_solicitada,
   * rechazo obligatorio con motivo o devolución a Pendiente por coordinador/admin_empresa.
   */
  async revisarPorCoordinador(
    solicitudId: string,
    data: Partial<RevisarSolicitudInsumoDTO>,
    user: AuthUserContext
  ) {
    if (!isUuid(solicitudId)) throw new AppError('Solicitud de insumos no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);
    if (user.rol !== 'coordinador' && user.rol !== 'admin_empresa') {
      throw new AppError('Solo el coordinador o administrador de empresa puede revisar insumos', 403);
    }

    const solicitud = await SolicitudInsumo.findOne({
      where: { id: solicitudId, empresa_id: user.empresa_id },
      include: [{ association: 'items' }],
    });
    if (!solicitud) throw new AppError('Solicitud de insumos no encontrada', 404);

    if (data.accion === 'DevolverPendiente') {
      await sequelize.transaction(async (t) => {
        await solicitud.update({ estado: 'Pendiente', motivo_rechazo: null }, { transaction: t });
        await InsumoItem.update(
          { cantidad_aprobada: null },
          { where: { solicitud_id: solicitud.id }, transaction: t }
        );
      });
      return SolicitudInsumo.findByPk(solicitud.id, { include: [{ association: 'items' }] });
    }

    const itemsExistentes = await InsumoItem.findAll({ where: { solicitud_id: solicitud.id } });
    const ajustesMap = new Map((data.items ?? []).map((i) => [i.item_id, i.cantidad_aprobada]));

    let todasEnCero = data.accion === 'Rechazar';
    if (data.accion === 'Aprobar') {
      const cantidadesFinales = itemsExistentes.map((item) => {
        const ajustada = ajustesMap.get(item.id);
        const valor = ajustada !== undefined ? ajustada : item.cantidad_solicitada;
        if (valor < 0) throw new AppError('La cantidad_aprobada no puede ser negativa', 400);
        return valor;
      });
      todasEnCero = cantidadesFinales.every((c) => c === 0);
    }

    if (todasEnCero && !data.motivo_rechazo?.trim()) {
      throw new AppError(
        'Debes indicar un motivo_rechazo obligatorio al rechazar o fijar todas las cantidades en 0',
        400
      );
    }

    await sequelize.transaction(async (t) => {
      for (const item of itemsExistentes) {
        const aprobada = todasEnCero
          ? 0
          : ajustesMap.has(item.id)
            ? ajustesMap.get(item.id)!
            : item.cantidad_solicitada;
        await item.update({ cantidad_aprobada: aprobada }, { transaction: t });
      }

      const nuevoEstado: EstadoInsumo = todasEnCero ? 'Rechazado' : 'Aceptado';
      await solicitud.update(
        {
          estado: nuevoEstado,
          motivo_rechazo: todasEnCero ? data.motivo_rechazo!.trim() : null,
        },
        { transaction: t }
      );

      await notificacionesService.crearMultiples(
        {
          usuario_ids: [solicitud.tecnico_lider_id],
          empresa_id: solicitud.empresa_id,
          tarea_id: solicitud.tarea_id,
          tipo: 'INSUMO_ACTUALIZADO',
          titulo: `Solicitud de insumos ${nuevoEstado}`,
          mensaje: todasEnCero
            ? `Tu solicitud de insumos fue rechazada. Motivo: ${data.motivo_rechazo!.trim()}`
            : 'Tu solicitud de insumos fue aceptada por el coordinador.',
        },
        t
      );
    });

    return SolicitudInsumo.findByPk(solicitud.id, { include: [{ association: 'items' }] });
  }

  /**
   * REQ_INS_03: Gestión del flujo de despacho: Pendiente -> Aceptado -> Enviado -> Entregado (o Rechazado).
   */
  async cambiarEstadoDespacho(
    solicitudId: string,
    data: Partial<CambiarEstadoDespachoDTO>,
    user: AuthUserContext
  ) {
    if (!isUuid(solicitudId)) throw new AppError('Solicitud de insumos no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);
    if (user.rol !== 'coordinador' && user.rol !== 'admin_empresa') {
      throw new AppError('Solo el coordinador o administrador puede gestionar el despacho', 403);
    }

    const solicitud = await SolicitudInsumo.findOne({
      where: { id: solicitudId, empresa_id: user.empresa_id },
    });
    if (!solicitud) throw new AppError('Solicitud de insumos no encontrada', 404);
    if (!data.estado) throw new AppError('El nuevo estado es obligatorio', 400);

    const permitidos = TRANSICIONES_DESPACHO[solicitud.estado] ?? [];
    if (!permitidos.includes(data.estado)) {
      throw new AppError(
        `Transición de despacho no permitida de "${solicitud.estado}" a "${data.estado}"`,
        409
      );
    }

    if (data.estado === 'Rechazado' && !data.motivo_rechazo?.trim()) {
      throw new AppError('El motivo_rechazo es obligatorio al rechazar la solicitud', 400);
    }

    await solicitud.update({
      estado: data.estado,
      motivo_rechazo: data.estado === 'Rechazado' ? data.motivo_rechazo!.trim() : null,
    });

    await notificacionesService.crearMultiples({
      usuario_ids: [solicitud.tecnico_lider_id],
      empresa_id: solicitud.empresa_id,
      tarea_id: solicitud.tarea_id,
      tipo: 'INSUMO_ACTUALIZADO',
      titulo: `Despacho de insumos: ${data.estado}`,
      mensaje: `El estado de tu solicitud de insumos cambió a "${data.estado}".`,
    });

    return SolicitudInsumo.findByPk(solicitud.id, { include: [{ association: 'items' }] });
  }
}
