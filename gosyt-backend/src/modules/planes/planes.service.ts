import { Op, Transaction } from 'sequelize';
import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import { Empresa, PlanEmpresa } from '../empresas/empresa.model';
import { Usuario } from '../usuarios/usuarios.model';
import { asegurarPlanesPorDefecto, Plan } from './planes.model';

export interface CreatePlanDTO {
  nombre: string;
  duracion_meses: number;
  max_administradores?: number;
  max_coordinadores: number;
  max_tecnicos: number;
  precio_cop: number;
  descripcion?: string;
  estado?: 'Activo' | 'Inactivo';
}

export interface UpdatePlanDTO extends Partial<CreatePlanDTO> {}

export class PlanesService {
  async listar(rol: string) {
    await asegurarPlanesPorDefecto();
    const where = rol === 'owner_gosyt' ? {} : { estado: 'Activo' };
    return Plan.findAll({ where, order: [['precio_cop', 'ASC']] });
  }

  async listarPublicos() {
    await asegurarPlanesPorDefecto();
    return Plan.findAll({
      where: {
        estado: 'Activo',
        precio_cop: { [Op.gt]: 0 },
      },
      order: [['precio_cop', 'ASC']],
    });
  }

  async crear(data: Partial<CreatePlanDTO>) {
    if (!data.nombre?.trim()) throw new AppError('El nombre del plan es obligatorio', 400);
    if (typeof data.max_coordinadores !== 'number' || data.max_coordinadores < 0) {
      throw new AppError('max_coordinadores inválido', 400);
    }
    if (typeof data.max_tecnicos !== 'number' || data.max_tecnicos < 0) {
      throw new AppError('max_tecnicos inválido', 400);
    }
    if (typeof data.precio_cop !== 'number' || data.precio_cop < 0) {
      throw new AppError('precio_cop inválido', 400);
    }

    const existe = await Plan.findOne({ where: { nombre: data.nombre.trim() } });
    if (existe) throw new AppError('Ya existe un plan con ese nombre', 409);

    return Plan.create({
      nombre: data.nombre.trim(),
      duracion_meses: data.duracion_meses ?? 1,
      max_administradores: data.max_administradores ?? 1,
      max_coordinadores: data.max_coordinadores,
      max_tecnicos: data.max_tecnicos,
      precio_cop: data.precio_cop,
      descripcion: data.descripcion?.trim() ?? null,
      estado: data.estado ?? 'Activo',
    });
  }

  async actualizar(id: string, data: UpdatePlanDTO) {
    if (!isUuid(id)) throw new AppError('Plan no encontrado', 404);
    const plan = await Plan.findByPk(id);
    if (!plan) throw new AppError('Plan no encontrado', 404);

    if (data.max_coordinadores !== undefined && data.max_coordinadores < 0) {
      throw new AppError('max_coordinadores inválido', 400);
    }
    if (data.max_tecnicos !== undefined && data.max_tecnicos < 0) {
      throw new AppError('max_tecnicos inválido', 400);
    }
    if (data.precio_cop !== undefined && data.precio_cop < 0) {
      throw new AppError('precio_cop inválido', 400);
    }

    await plan.update({
      ...(data.nombre !== undefined && { nombre: data.nombre.trim() }),
      ...(data.duracion_meses !== undefined && { duracion_meses: data.duracion_meses }),
      ...(data.max_administradores !== undefined && {
        max_administradores: data.max_administradores,
      }),
      ...(data.max_coordinadores !== undefined && { max_coordinadores: data.max_coordinadores }),
      ...(data.max_tecnicos !== undefined && { max_tecnicos: data.max_tecnicos }),
      ...(data.precio_cop !== undefined && { precio_cop: data.precio_cop }),
      ...(data.descripcion !== undefined && { descripcion: data.descripcion?.trim() ?? null }),
      ...(data.estado !== undefined && { estado: data.estado }),
    });

    return plan;
  }

  /**
   * Evalúa si cambiar al plan destino implica un downgrade con exceso de usuarios activos.
   */
  async verificarImpactoCambioPlan(empresaId: string, planId: string) {
    if (!isUuid(planId)) throw new AppError('Plan no encontrado', 404);
    await asegurarPlanesPorDefecto();
    const plan = await Plan.findByPk(planId);
    if (!plan || plan.estado !== 'Activo') {
      throw new AppError('Plan no encontrado o inactivo', 404);
    }

    const empleadosActivos = await Usuario.findAll({
      where: {
        empresa_id: empresaId,
        rol: { [Op.in]: ['coordinador', 'tecnico'] },
        estado_habilitacion: 'Activo',
      },
      attributes: ['id', 'nombre', 'apellido', 'correo', 'rol', 'estado_credenciales'],
      order: [['nombre', 'ASC']],
    });

    const coordinadoresActivos = empleadosActivos.filter((u) => u.rol === 'coordinador');
    const tecnicosActivos = empleadosActivos.filter((u) => u.rol === 'tecnico');

    const excesoCoordinadores = Math.max(0, coordinadoresActivos.length - plan.max_coordinadores);
    const excesoTecnicos = Math.max(0, tecnicosActivos.length - plan.max_tecnicos);

    return {
      plan,
      requiere_seleccion_downgrade: excesoCoordinadores > 0 || excesoTecnicos > 0,
      exceso_coordinadores: excesoCoordinadores,
      exceso_tecnicos: excesoTecnicos,
      coordinadores_activos: coordinadoresActivos,
      tecnicos_activos: tecnicosActivos,
    };
  }

  /**
   * Aplica el cambio de plan sobre la empresa (upgrade o downgrade con inactivación selectiva).
   */
  async aplicarPlanAEmpresa(
    empresaId: string,
    plan: Plan,
    usuariosAMantenerIds?: string[],
    transaction?: Transaction
  ) {
    const ejecutar = async (t: Transaction) => {
      const empresa = await Empresa.findByPk(empresaId, { transaction: t });
      if (!empresa) throw new AppError('Empresa no encontrada', 404);

      const empleadosActivos = await Usuario.findAll({
        where: {
          empresa_id: empresaId,
          rol: { [Op.in]: ['coordinador', 'tecnico'] },
          estado_habilitacion: 'Activo',
        },
        transaction: t,
      });

      const coordsActivos = empleadosActivos.filter((u) => u.rol === 'coordinador');
      const tecsActivos = empleadosActivos.filter((u) => u.rol === 'tecnico');

      const hayExceso =
        coordsActivos.length > plan.max_coordinadores || tecsActivos.length > plan.max_tecnicos;

      if (hayExceso) {
        if (!Array.isArray(usuariosAMantenerIds)) {
          throw new AppError(
            `El plan "${plan.nombre}" tiene límites menores a tus usuarios activos (${coordsActivos.length}/${plan.max_coordinadores} coordinadores, ${tecsActivos.length}/${plan.max_tecnicos} técnicos). Debes seleccionar qué usuarios mantener activos.`,
            409
          );
        }

        const mantenerSet = new Set(usuariosAMantenerIds);
        const coordsMantenidos = coordsActivos.filter((u) => mantenerSet.has(u.id));
        const tecsMantenidos = tecsActivos.filter((u) => mantenerSet.has(u.id));

        if (coordsMantenidos.length > plan.max_coordinadores) {
          throw new AppError(
            `Solo puedes mantener hasta ${plan.max_coordinadores} coordinador(es) activos en este plan`,
            400
          );
        }
        if (tecsMantenidos.length > plan.max_tecnicos) {
          throw new AppError(
            `Solo puedes mantener hasta ${plan.max_tecnicos} técnico(s) activos en este plan`,
            400
          );
        }

        const aInactivarIds = empleadosActivos
          .filter((u) => !mantenerSet.has(u.id))
          .map((u) => u.id);

        if (aInactivarIds.length > 0) {
          await Usuario.update(
            { estado_habilitacion: 'Inactivo', token_seguridad: null, token_expiracion: null },
            { where: { id: { [Op.in]: aInactivarIds } }, transaction: t }
          );
        }
      }

      const nuevaFechaVencimiento = new Date();
      nuevaFechaVencimiento.setMonth(nuevaFechaVencimiento.getMonth() + plan.duracion_meses);

      await empresa.update(
        {
          plan: plan.nombre as PlanEmpresa,
          estado: 'Activa',
          trialExpiresAt: nuevaFechaVencimiento,
        },
        { transaction: t }
      );

      return empresa;
    };

    if (transaction) return ejecutar(transaction);
    return sequelize.transaction(ejecutar);
  }
}
