import crypto from 'crypto';
import { Op } from 'sequelize';
import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { hashPassword } from '../../core/utils/hash';
import { isUuid } from '../../core/utils/validators';
import { Usuario } from './usuarios.model';
import { Empresa } from '../empresas/empresa.model';
import { CreateUsuarioDTO, RolEmpleado, UpdateUsuarioDTO } from './usuarios.dto';
import {
  ROLES_EMPLEADO,
  validarCamposUsuarioManual,
  validarRolEmpleado,
  verificarUnicidadCorreoYDocumento,
} from './usuarios.validation';
import { UsuarioCuposService } from './services/usuario-cupos.service';
import { UsuarioActivacionService } from './services/usuario-activacion.service';

const CAMPOS_SENSIBLES = ['password_hash', 'token_seguridad', 'token_expiracion'];

const cuposService = new UsuarioCuposService();
const activacionService = new UsuarioActivacionService();

export class UsuarioService {
  /**
   * Proceso 1: Registro manual individual de coordinador o tecnico por admin_empresa.
   */
  async create(data: Partial<CreateUsuarioDTO> & { password?: unknown }, empresaId: string | null) {
    if (!empresaId) {
      throw new AppError('Tu usuario no tiene empresa asociada', 403);
    }

    const datosValidados = validarCamposUsuarioManual(data);
    await verificarUnicidadCorreoYDocumento(
      datosValidados.correo,
      datosValidados.tipo_documento,
      datosValidados.cedula
    );

    const resultado = await sequelize.transaction(async (t) => {
      await cuposService.validarDisponibilidad(empresaId, { [datosValidados.rol]: 1 }, t);

      const { token, tokenHash, expiresAt } = activacionService.prepararTokenActivacion();
      const passwordTemporal = await hashPassword(crypto.randomBytes(32).toString('hex'));

      const usuario = await Usuario.create(
        {
          nombre: datosValidados.nombre,
          apellido: datosValidados.apellido,
          tipo_documento: datosValidados.tipo_documento,
          cedula: datosValidados.cedula,
          correo: datosValidados.correo,
          telefono: datosValidados.telefono,
          password_hash: passwordTemporal,
          rol: datosValidados.rol,
          estado_habilitacion: 'Activo',
          estado_credenciales: 'PENDIENTE_CREACION',
          token_seguridad: tokenHash,
          token_expiracion: expiresAt,
          empresa_id: empresaId,
        },
        { transaction: t }
      );

      const { password_hash, token_seguridad, token_expiracion, ...usuarioSeguro } = usuario.toJSON();
      return { usuario: usuarioSeguro, token_activacion: token };
    });

    const empresa = await Empresa.findByPk(empresaId, { attributes: ['nombre'] });
    activacionService.notificarEnvioCorreo(datosValidados.correo, resultado.token_activacion, {
      nombre: `${datosValidados.nombre} ${datosValidados.apellido}`.trim(),
      nombreEmpresa: empresa?.nombre,
      rol: datosValidados.rol,
    });
    return resultado;
  }

  async obtenerCupos(empresaId: string | null) {
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);
    return cuposService.obtenerResumenCupos(empresaId);
  }

  async findAll(
    empresaId: string | null,
    callerRol: string,
    filtros?: { rol?: string; estado?: string }
  ) {
    if (!empresaId) {
      throw new AppError('Tu usuario no tiene empresa asociada', 403);
    }

    if (filtros?.rol && !ROLES_EMPLEADO.includes(filtros.rol as RolEmpleado)) {
      throw new AppError('Filtro de rol no válido (use coordinador o tecnico)', 400);
    }
    if (filtros?.estado && filtros.estado !== 'Activo' && filtros.estado !== 'Inactivo') {
      throw new AppError('Filtro de estado no válido (use Activo o Inactivo)', 400);
    }

    const where: Record<string, unknown> = {
      empresa_id: empresaId,
      ...(filtros?.rol ? { rol: filtros.rol } : {}),
      ...(filtros?.estado ? { estado_habilitacion: filtros.estado } : {}),
    };

    if (callerRol === 'coordinador') {
      return Usuario.findAll({
        where,
        attributes: [
          'id',
          'nombre',
          'apellido',
          'cedula',
          'tipo_documento',
          'correo',
          'telefono',
          'rol',
          'estado_habilitacion',
          'avatar_url',
        ],
        order: [['nombre', 'ASC']],
      });
    }

    return Usuario.findAll({
      where,
      attributes: { exclude: CAMPOS_SENSIBLES },
      order: [['createdAt', 'DESC']],
    });
  }

  async findById(id: string, empresaId: string | null, callerRol: string) {
    if (!isUuid(id)) throw new AppError('Usuario no encontrado', 404);
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);

    const usuario = await Usuario.findOne({
      where: { id, empresa_id: empresaId },
      attributes:
        callerRol === 'coordinador'
          ? ['id', 'nombre', 'apellido', 'correo', 'telefono', 'rol', 'estado_habilitacion']
          : { exclude: CAMPOS_SENSIBLES },
    });

    if (!usuario) throw new AppError('Usuario no encontrado', 404);
    return usuario;
  }

  async update(
    id: string,
    data: UpdateUsuarioDTO & { rol?: unknown; empresa_id?: unknown },
    empresaId: string | null,
    callerId: string
  ) {
    if (!isUuid(id)) throw new AppError('Usuario no encontrado', 404);
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);

    const usuario = await Usuario.findOne({
      where: { id, empresa_id: empresaId },
      attributes: { exclude: CAMPOS_SENSIBLES },
    });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    if (usuario.rol === 'owner_gosyt' || (usuario.rol === 'admin_empresa' && usuario.id !== callerId)) {
      throw new AppError('No puedes modificar a un administrador ni a un owner', 403);
    }

    if (data.estado_habilitacion !== undefined) {
      return this.cambiarEstadoUsuario(id, data.estado_habilitacion, empresaId, callerId);
    }

    const nuevoTipoDoc = (data.tipo_documento ?? usuario.tipo_documento ?? '').trim().toUpperCase();
    const nuevaCedula = (data.cedula ?? usuario.cedula ?? '').trim();
    if ((data.tipo_documento !== undefined || data.cedula !== undefined) && nuevoTipoDoc && nuevaCedula) {
      await verificarUnicidadCorreoYDocumento(usuario.correo, nuevoTipoDoc, nuevaCedula, usuario.id);
    }

    await usuario.update({
      ...(data.nombre !== undefined && { nombre: data.nombre.trim() }),
      ...(data.apellido !== undefined && { apellido: data.apellido.trim() }),
      ...(data.tipo_documento !== undefined && { tipo_documento: nuevoTipoDoc }),
      ...(data.cedula !== undefined && { cedula: nuevaCedula }),
      ...(data.telefono !== undefined && { telefono: data.telefono.trim() }),
      ...(data.mustChangePassword !== undefined && {
        mustChangePassword: data.mustChangePassword,
      }),
    });

    return usuario;
  }

  async updateRole(
    id: string,
    nuevoRol: unknown,
    empresaId: string | null,
    callerId: string
  ) {
    if (!isUuid(id)) throw new AppError('Usuario no encontrado', 404);
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);
    if (id === callerId) {
      throw new AppError('No puedes cambiar tu propio rol', 403);
    }

    validarRolEmpleado(nuevoRol);

    const usuario = await Usuario.findOne({
      where: { id, empresa_id: empresaId },
      attributes: { exclude: CAMPOS_SENSIBLES },
    });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    if (usuario.rol === 'owner_gosyt' || usuario.rol === 'admin_empresa') {
      throw new AppError('No puedes modificar el rol de un administrador o owner', 403);
    }

    if (usuario.rol !== nuevoRol && usuario.estado_habilitacion === 'Activo') {
      await cuposService.validarDisponibilidad(empresaId, { [nuevoRol]: 1 });
    }

    await usuario.update({ rol: nuevoRol });
    return usuario;
  }

  /**
   * 5.1 Reenvío de enlace de activación (invalida token anterior y genera uno nuevo a 3 días).
   */
  async reenviarActivacion(id: string, empresaId: string | null) {
    if (!isUuid(id)) throw new AppError('Usuario no encontrado', 404);
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);

    const usuario = await Usuario.findOne({ where: { id, empresa_id: empresaId } });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    const { token_activacion, token_expiracion } = await activacionService.regenerarTokenYReenviar(
      usuario
    );

    return {
      message: 'Enlace de activación reenviado con nueva vigencia de 3 días',
      token_activacion,
      token_expiracion,
    };
  }

  /**
   * 5.2 Activación e inactivación manual (Activo <-> Inactivo) con control de cupos y liberación.
   */
  async cambiarEstadoUsuario(
    id: string,
    nuevoEstado: 'Activo' | 'Inactivo',
    empresaId: string | null,
    callerId: string
  ) {
    if (!isUuid(id)) throw new AppError('Usuario no encontrado', 404);
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);
    if (nuevoEstado !== 'Activo' && nuevoEstado !== 'Inactivo') {
      throw new AppError('Estado no válido (use Activo o Inactivo)', 400);
    }
    if (id === callerId && nuevoEstado === 'Inactivo') {
      throw new AppError('No puedes desactivar tu propia cuenta', 400);
    }

    const usuario = await Usuario.findOne({ where: { id, empresa_id: empresaId } });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    if (usuario.rol === 'owner_gosyt' || usuario.rol === 'admin_empresa') {
      throw new AppError('No puedes cambiar el estado de un administrador o owner desde este módulo', 403);
    }

    if (usuario.estado_habilitacion === nuevoEstado) {
      const { password_hash, token_seguridad, token_expiracion, ...seguro } = usuario.toJSON();
      return { message: `El usuario ya se encuentra ${nuevoEstado}`, usuario: seguro };
    }

    if (nuevoEstado === 'Inactivo') {
      await usuario.update({
        estado_habilitacion: 'Inactivo',
        token_seguridad: null,
        token_expiracion: null,
      });

      const { password_hash, token_seguridad, token_expiracion, ...seguro } = usuario.toJSON();
      return {
        message: 'Usuario inactivado. Su cupo ha sido liberado.',
        usuario: seguro,
      };
    }

    // Activar usuario (Inactivo -> Activo)
    validarRolEmpleado(usuario.rol);
    const rol = usuario.rol;
    let tokenGenerado: string | null = null;

    await sequelize.transaction(async (t) => {
      await cuposService.validarDisponibilidad(empresaId, { [rol]: 1 }, t);

      if (usuario.estado_credenciales === 'PENDIENTE_CREACION') {
        const { token, tokenHash, expiresAt } = activacionService.prepararTokenActivacion();
        tokenGenerado = token;
        await usuario.update(
          {
            estado_habilitacion: 'Activo',
            token_seguridad: tokenHash,
            token_expiracion: expiresAt,
          },
          { transaction: t }
        );
      } else {
        await usuario.update({ estado_habilitacion: 'Activo' }, { transaction: t });
      }
    });

    if (tokenGenerado) {
      activacionService.notificarEnvioCorreo(usuario.correo, tokenGenerado);
    }

    const { password_hash, token_seguridad, token_expiracion, ...seguro } = usuario.toJSON();
    return {
      message:
        usuario.estado_credenciales === 'PENDIENTE_CREACION'
          ? 'Usuario activado como Pendiente de activación y enlace enviado'
          : 'Usuario reactivado con sus credenciales existentes',
      usuario: seguro,
      ...(tokenGenerado ? { token_activacion: tokenGenerado } : {}),
    };
  }

  /**
   * 5.3 Habilitación masiva de usuarios inactivos tras mejora de plan.
   */
  async habilitarMasivo(usuarioIds: string[], empresaId: string | null) {
    if (!empresaId) throw new AppError('Tu usuario no tiene empresa asociada', 403);
    if (!Array.isArray(usuarioIds) || usuarioIds.length === 0) {
      throw new AppError('Debes seleccionar al menos un usuario inactivo', 400);
    }

    const usuarios = await Usuario.findAll({
      where: {
        id: { [Op.in]: usuarioIds },
        empresa_id: empresaId,
        estado_habilitacion: 'Inactivo',
        rol: { [Op.in]: [...ROLES_EMPLEADO] },
      },
    });

    if (usuarios.length !== usuarioIds.length) {
      throw new AppError(
        'Uno o más usuarios no existen, no son inactivos o no pertenecen a tu empresa',
        400
      );
    }

    const reqCoord = usuarios.filter((u) => u.rol === 'coordinador').length;
    const reqTec = usuarios.filter((u) => u.rol === 'tecnico').length;
    const tokens: Array<{ correo: string; token_activacion: string }> = [];

    await sequelize.transaction(async (t) => {
      await cuposService.validarDisponibilidad(
        empresaId,
        { coordinador: reqCoord, tecnico: reqTec },
        t
      );

      for (const usuario of usuarios) {
        if (usuario.estado_credenciales === 'PENDIENTE_CREACION') {
          const { token, tokenHash, expiresAt } = activacionService.prepararTokenActivacion();
          await usuario.update(
            {
              estado_habilitacion: 'Activo',
              token_seguridad: tokenHash,
              token_expiracion: expiresAt,
            },
            { transaction: t }
          );
          tokens.push({ correo: usuario.correo, token_activacion: token });
        } else {
          await usuario.update({ estado_habilitacion: 'Activo' }, { transaction: t });
        }
      }
    });

    for (const t of tokens) {
      activacionService.notificarEnvioCorreo(t.correo, t.token_activacion);
    }

    return {
      message: `${usuarios.length} usuario(s) habilitados correctamente`,
      habilitados: usuarios.length,
      tokens_activacion: tokens,
    };
  }
}
