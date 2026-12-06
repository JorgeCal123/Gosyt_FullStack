import { Transaction } from 'sequelize';
import { AppError } from '../../../core/errors/AppError';
import { Empresa, PlanEmpresa } from '../../empresas/empresa.model';
import { asegurarPlanesPorDefecto, Plan } from '../../planes/planes.model';
import { Usuario } from '../usuarios.model';
import { RolEmpleado } from '../usuarios.dto';

export interface PlanLimites {
  plan: PlanEmpresa;
  administradores: number;
  coordinadores: number;
  tecnicos: number;
  duracionMeses: number;
  precioCop: number;
}

export const CATALOGO_PLANES: Record<PlanEmpresa, PlanLimites> = {
  'Prueba gratuita': {
    plan: 'Prueba gratuita',
    administradores: 1,
    coordinadores: 1,
    tecnicos: 3,
    duracionMeses: 1,
    precioCop: 0,
  },
  Mensual: {
    plan: 'Mensual',
    administradores: 1,
    coordinadores: 2,
    tecnicos: 6,
    duracionMeses: 1,
    precioCop: 149900,
  },
  Semestral: {
    plan: 'Semestral',
    administradores: 1,
    coordinadores: 4,
    tecnicos: 12,
    duracionMeses: 6,
    precioCop: 749900,
  },
  'Anual empresarial': {
    plan: 'Anual empresarial',
    administradores: 1,
    coordinadores: 10,
    tecnicos: 35,
    duracionMeses: 12,
    precioCop: 1399900,
  },
};

export interface ResumenCuposEmpresa {
  plan: PlanEmpresa;
  limites: {
    coordinador: number;
    tecnico: number;
  };
  usados: {
    coordinador: number;
    tecnico: number;
  };
  disponibles: {
    coordinador: number;
    tecnico: number;
  };
}

export class UsuarioCuposService {
  /**
   * Obtiene los cupos usados y disponibles de una empresa.
   * Regla: Solo estado_habilitacion === 'Activo' (incluye Activos y Pendientes de activación)
   * consumen cupo. Los 'Inactivo' y borradores NO consumen cupo.
   */
  async obtenerResumenCupos(
    empresaId: string,
    transaction?: Transaction
  ): Promise<ResumenCuposEmpresa> {
    const empresa = await Empresa.findByPk(empresaId, { transaction });
    if (!empresa) throw new AppError('Empresa no encontrada', 404);

    await asegurarPlanesPorDefecto();
    const planNombre = (empresa.plan ?? 'Prueba gratuita') as PlanEmpresa;
    const planDb = await Plan.findOne({ where: { nombre: planNombre }, transaction });
    const configFallback = CATALOGO_PLANES[planNombre] ?? CATALOGO_PLANES['Prueba gratuita'];
    const maxCoordinadores = planDb ? planDb.max_coordinadores : configFallback.coordinadores;
    const maxTecnicos = planDb ? planDb.max_tecnicos : configFallback.tecnicos;

    const [coordinadoresUsados, tecnicosUsados] = await Promise.all([
      Usuario.count({
        where: {
          empresa_id: empresaId,
          rol: 'coordinador',
          estado_habilitacion: 'Activo',
        },
        transaction,
      }),
      Usuario.count({
        where: {
          empresa_id: empresaId,
          rol: 'tecnico',
          estado_habilitacion: 'Activo',
        },
        transaction,
      }),
    ]);

    return {
      plan: planNombre,
      limites: {
        coordinador: maxCoordinadores,
        tecnico: maxTecnicos,
      },
      usados: {
        coordinador: coordinadoresUsados,
        tecnico: tecnicosUsados,
      },
      disponibles: {
        coordinador: Math.max(0, maxCoordinadores - coordinadoresUsados),
        tecnico: Math.max(0, maxTecnicos - tecnicosUsados),
      },
    };
  }

  /**
   * Valida que la empresa tenga suficientes cupos disponibles antes de habilitar uno o varios empleados.
   */
  async validarDisponibilidad(
    empresaId: string,
    requeridos: Partial<Record<RolEmpleado, number>>,
    transaction?: Transaction
  ): Promise<ResumenCuposEmpresa> {
    const resumen = await this.obtenerResumenCupos(empresaId, transaction);

    const reqCoord = requeridos.coordinador ?? 0;
    const reqTec = requeridos.tecnico ?? 0;

    if (reqCoord > resumen.disponibles.coordinador) {
      throw new AppError(
        `Cupo insuficiente para coordinadores en el plan "${resumen.plan}" (disponibles: ${resumen.disponibles.coordinador}, requeridos: ${reqCoord}). Inactiva un coordinador o mejora tu plan.`,
        409
      );
    }

    if (reqTec > resumen.disponibles.tecnico) {
      throw new AppError(
        `Cupo insuficiente para técnicos en el plan "${resumen.plan}" (disponibles: ${resumen.disponibles.tecnico}, requeridos: ${reqTec}). Inactiva un técnico o mejora tu plan.`,
        409
      );
    }

    return resumen;
  }
}
