import { Op } from 'sequelize';
import { AppError } from '../../core/errors/AppError';
import { Empresa } from '../empresas/empresa.model';
import { Solicitud } from '../solicitudes/solicitudes.model';
import { Pago } from '../pagos/pagos.model';
import { UsuarioCuposService } from '../usuarios/services/usuario-cupos.service';
import { AsignacionTarea, Tarea } from '../tareas/tareas.model';
import { calcularEstaRetrasada, AuthUserContext } from '../tareas/tareas.service';
import { Evidencia } from '../evidencias/evidencias.model';
import { SolicitudInsumo } from '../insumos/insumos.model';

const cuposService = new UsuarioCuposService();

export class DashboardsService {
  async obtenerDashboard(user: AuthUserContext) {
    if (user.rol === 'owner_gosyt') {
      return this.dashboardOwner(user.empresa_id);
    }
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    if (user.rol === 'admin_empresa') {
      return this.dashboardAdminEmpresa(user.empresa_id);
    }
    if (user.rol === 'coordinador') {
      return this.dashboardCoordinador(user.id, user.empresa_id);
    }
    return this.dashboardTecnico(user.id, user.empresa_id);
  }

  private async dashboardOwner(excluirEmpresaId: string | null) {
    const empresas = await Empresa.findAll({
      where: excluirEmpresaId ? { id: { [Op.ne]: excluirEmpresaId } } : {},
    });

    const activas = empresas.filter((e) => e.estado === 'Activa');
    const porPlan = {
      'Prueba gratuita': empresas.filter((e) => (e.plan ?? 'Prueba gratuita') === 'Prueba gratuita').length,
      Mensual: empresas.filter((e) => e.plan === 'Mensual').length,
      Semestral: empresas.filter((e) => e.plan === 'Semestral').length,
      'Anual empresarial': empresas.filter((e) => e.plan === 'Anual empresarial').length,
    };

    const pagosAprobados = await Pago.findAll({
      where: { estado: 'Aprobado' },
      attributes: ['valor_cop'],
      raw: true,
    });
    const ingresosTotales = pagosAprobados.reduce((acc, p) => acc + Number(p.valor_cop), 0);

    const solicitudesPendientes = await Solicitud.countDocuments({ estado: 'Pendiente' });
    const solicitudesRechazadas = await Solicitud.countDocuments({ estado: 'Rechazada' });

    return {
      rol: 'owner_gosyt',
      total_empresas: empresas.length,
      empresas_activas: activas.length,
      empresas_por_plan: porPlan,
      ingresos_generados_cop: ingresosTotales,
      solicitudes_pendientes: solicitudesPendientes,
      solicitudes_rechazadas: solicitudesRechazadas,
    };
  }

  private contarEstadosTareas(tareas: Tarea[]) {
    return {
      total: tareas.length,
      pendientes: tareas.filter((t) => t.estado === 'Pendiente').length,
      en_proceso: tareas.filter((t) => t.estado === 'En proceso').length,
      pausadas: tareas.filter((t) => t.estado === 'Pausada').length,
      completadas: tareas.filter((t) => t.estado === 'Completada').length,
      finalizadas: tareas.filter((t) => t.estado === 'Finalizada').length,
      retrasadas: tareas.filter((t) => calcularEstaRetrasada(t)).length,
    };
  }

  private async dashboardAdminEmpresa(empresaId: string) {
    const empresa = await Empresa.findByPk(empresaId);
    if (!empresa) throw new AppError('Empresa no encontrada', 404);

    const cupos = await cuposService.obtenerResumenCupos(empresaId);
    const tareas = await Tarea.findAll({ where: { empresa_id: empresaId } });

    const diasRestantes = empresa.trialExpiresAt
      ? Math.max(
          0,
          Math.ceil((new Date(empresa.trialExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        )
      : null;

    return {
      rol: 'admin_empresa',
      empresa: {
        nombre: empresa.nombre,
        correo_contacto: empresa.correo_contacto,
        telefono: empresa.telefono,
        logo_url: empresa.logo_url,
        estado: empresa.estado,
        plan: empresa.plan,
        fecha_vencimiento: empresa.trialExpiresAt,
        dias_restantes: diasRestantes,
      },
      cupos,
      tareas: this.contarEstadosTareas(tareas),
    };
  }

  private async dashboardCoordinador(userId: string, empresaId: string) {
    const misTareas = await Tarea.findAll({
      where: { empresa_id: empresaId, coordinador_id: userId },
    });
    const insumosPendientes = await SolicitudInsumo.count({
      where: { empresa_id: empresaId, estado: 'Pendiente' },
    });
    const evidenciasRecientes = await Evidencia.count({
      where: { empresa_id: empresaId },
    });

    return {
      rol: 'coordinador',
      mis_tareas: this.contarEstadosTareas(misTareas),
      solicitudes_insumos_pendientes: insumosPendientes,
      total_evidencias_empresa: evidenciasRecientes,
    };
  }

  private async dashboardTecnico(userId: string, empresaId: string) {
    const asignaciones = await AsignacionTarea.findAll({
      where: { tecnico_id: userId },
      raw: true,
    });
    const tareaIds = asignaciones.map((a) => a.tarea_id);
    const tareasLiderIds = asignaciones.filter((a) => a.es_lider).map((a) => a.tarea_id);

    const misTareas =
      tareaIds.length > 0
        ? await Tarea.findAll({ where: { id: { [Op.in]: tareaIds }, empresa_id: empresaId } })
        : [];

    const evidenciasRecientes =
      tareaIds.length > 0
        ? await Evidencia.count({ where: { tarea_id: { [Op.in]: tareaIds }, empresa_id: empresaId } })
        : 0;

    return {
      rol: 'tecnico',
      mis_tareas: this.contarEstadosTareas(misTareas),
      tareas_como_lider: tareasLiderIds.length,
      evidencias_en_mis_tareas: evidenciasRecientes,
    };
  }
}
