import * as XLSX from 'xlsx';
import { Op } from 'sequelize';
import { AppError } from '../../core/errors/AppError';
import { AsignacionTarea, Tarea } from '../tareas/tareas.model';
import { calcularEstaRetrasada, AuthUserContext } from '../tareas/tareas.service';
import { SolicitudInsumo } from '../insumos/insumos.model';
import { Evidencia } from '../evidencias/evidencias.model';
import { EmpresaService } from '../empresas/empresa.service';

export type TipoReporte = 'tareas' | 'insumos' | 'evidencias' | 'empresas';

export interface FiltrosReporte {
  tipo: TipoReporte;
  desde?: string;
  hasta?: string;
  estado?: string;
  coordinador_id?: string;
  tecnico_id?: string;
}

const empresaService = new EmpresaService();

export class ReportesService {
  private buildFechaWhere(desde?: string, hasta?: string) {
    if (!desde && !hasta) return undefined;
    const rango: Record<symbol, Date> = {};
    if (desde) rango[Op.gte] = new Date(desde);
    if (hasta) {
      const h = new Date(hasta);
      h.setHours(23, 59, 59, 999);
      rango[Op.lte] = h;
    }
    return rango;
  }

  async consultar(filtros: FiltrosReporte, user: AuthUserContext) {
    const tipo = filtros.tipo || 'tareas';

    if (tipo === 'empresas') {
      if (user.rol !== 'owner_gosyt') {
        throw new AppError('Solo el owner_gosyt puede consultar el reporte general de empresas', 403);
      }
      const filas = await empresaService.listarResumenes(user.empresa_id);
      return {
        tipo: 'empresas',
        descripcion:
          'Resumen operativo y de suscripción de todas las empresas clientes registradas en GoSYT.',
        total: filas.length,
        filas: filtros.estado ? filas.filter((e) => e.estado === filtros.estado) : filas,
      };
    }

    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);
    const fechaWhere = this.buildFechaWhere(filtros.desde, filtros.hasta);

    if (tipo === 'tareas') {
      let tareaIdsTecnico: string[] | undefined;
      const tecnicoFiltro = user.rol === 'tecnico' ? user.id : filtros.tecnico_id;

      if (tecnicoFiltro) {
        const asigs = await AsignacionTarea.findAll({
          attributes: ['tarea_id'],
          where: { tecnico_id: tecnicoFiltro },
          raw: true,
        });
        tareaIdsTecnico = asigs.map((a) => a.tarea_id);
        if (tareaIdsTecnico.length === 0) {
          return {
            tipo: 'tareas',
            descripcion: 'Reporte de tareas operativas filtradas por estado, fechas y responsables.',
            total: 0,
            filas: [],
          };
        }
      }

      const tareas = await Tarea.findAll({
        where: {
          empresa_id: user.empresa_id,
          ...(filtros.estado && filtros.estado !== 'Retrasada' ? { estado: filtros.estado } : {}),
          ...(filtros.coordinador_id ? { coordinador_id: filtros.coordinador_id } : {}),
          ...(tareaIdsTecnico ? { id: { [Op.in]: tareaIdsTecnico } } : {}),
          ...(fechaWhere ? { createdAt: fechaWhere } : {}),
        },
        include: [{ association: 'coordinador', attributes: ['nombre', 'apellido', 'correo'] }],
        order: [['createdAt', 'DESC']],
      });

      const formateadas = tareas
        .map((t) => {
          const json = t.toJSON() as unknown as Record<string, unknown>;
          return {
            id: t.id,
            titulo: t.titulo,
            cliente: t.cliente,
            telefono: t.telefono,
            prioridad: t.prioridad,
            estado: t.estado,
            retrasada: calcularEstaRetrasada(t),
            fecha_limite: t.fecha_limite,
            fecha_creacion: t.createdAt,
            coordinador: json.coordinador
              ? `${(json.coordinador as { nombre: string }).nombre} ${(json.coordinador as { apellido: string }).apellido}`
              : 'N/A',
          };
        })
        .filter((t) => (filtros.estado === 'Retrasada' ? t.retrasada : true));

      return {
        tipo: 'tareas',
        descripcion:
          'Listado consolidado de tareas operativas con estado principal, condición de retraso y responsable.',
        total: formateadas.length,
        filas: formateadas,
      };
    }

    if (tipo === 'insumos') {
      const solicitudes = await SolicitudInsumo.findAll({
        where: {
          empresa_id: user.empresa_id,
          ...(filtros.estado ? { estado: filtros.estado } : {}),
          ...(filtros.tecnico_id ? { tecnico_lider_id: filtros.tecnico_id } : {}),
          ...(fechaWhere ? { createdAt: fechaWhere } : {}),
        },
        include: [
          { association: 'items' },
          { association: 'tarea', attributes: ['titulo'] },
          { association: 'tecnico_lider', attributes: ['nombre', 'apellido'] },
        ],
        order: [['createdAt', 'DESC']],
      });

      const filas = solicitudes.map((s) => {
        const j = s.toJSON() as unknown as {
          id: string;
          estado: string;
          justificacion: string;
          motivo_rechazo: string | null;
          createdAt: Date;
          tarea?: { titulo: string };
          tecnico_lider?: { nombre: string; apellido: string };
          items?: Array<{ nombre_material: string; cantidad_solicitada: number; cantidad_aprobada: number | null; unidad_medida: string }>;
        };
        return {
          id: j.id,
          tarea: j.tarea?.titulo ?? 'N/A',
          tecnico_lider: j.tecnico_lider ? `${j.tecnico_lider.nombre} ${j.tecnico_lider.apellido}` : 'N/A',
          estado: j.estado,
          justificacion: j.justificacion,
          materiales: (j.items ?? [])
            .map((i) => `${i.nombre_material}: sol=${i.cantidad_solicitada} / aprob=${i.cantidad_aprobada ?? '-'} (${i.unidad_medida})`)
            .join('; '),
          motivo_rechazo: j.motivo_rechazo ?? '',
          fecha: j.createdAt,
        };
      });

      return {
        tipo: 'insumos',
        descripcion:
          'Historial de solicitudes de materiales e insumos con cantidades solicitadas, aprobadas y estado de despacho.',
        total: filas.length,
        filas,
      };
    }

    // Evidencias
    const evidencias = await Evidencia.findAll({
      where: {
        empresa_id: user.empresa_id,
        ...(filtros.tecnico_id ? { tecnico_id: filtros.tecnico_id } : {}),
        ...(fechaWhere ? { createdAt: fechaWhere } : {}),
      },
      include: [
        { association: 'tarea', attributes: ['titulo', 'estado'] },
        { association: 'tecnico', attributes: ['nombre', 'apellido'] },
        { association: 'archivos' },
      ],
      order: [['createdAt', 'DESC']],
    });

    const filas = evidencias.map((e) => {
      const j = e.toJSON() as unknown as {
        id: string;
        descripcion: string | null;
        createdAt: Date;
        tarea?: { titulo: string; estado: string };
        tecnico?: { nombre: string; apellido: string };
        archivos?: Array<unknown>;
      };
      return {
        id: j.id,
        tarea: j.tarea?.titulo ?? 'N/A',
        estado_tarea: j.tarea?.estado ?? 'N/A',
        tecnico_lider: j.tecnico ? `${j.tecnico.nombre} ${j.tecnico.apellido}` : 'N/A',
        descripcion: j.descripcion ?? '',
        cantidad_archivos: j.archivos?.length ?? 0,
        fecha: j.createdAt,
      };
    });

    return {
      tipo: 'evidencias',
      descripcion: 'Registro de reportes de evidencia fotográfica y documental por tarea.',
      total: filas.length,
      filas,
    };
  }

  async exportarExcel(filtros: FiltrosReporte, user: AuthUserContext): Promise<Buffer> {
    const resultado = await this.consultar(filtros, user);
    const worksheet = XLSX.utils.json_to_sheet(resultado.filas as Record<string, unknown>[]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Reporte_${resultado.tipo}`);
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }
}
