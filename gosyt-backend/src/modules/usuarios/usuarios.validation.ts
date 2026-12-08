import { Op } from 'sequelize';
import { AppError } from '../../core/errors/AppError';
import { isEmail } from '../../core/utils/validators';
import { Usuario } from './usuarios.model';
import { CreateUsuarioDTO, RolEmpleado } from './usuarios.dto';

export const ROLES_EMPLEADO: readonly RolEmpleado[] = ['coordinador', 'tecnico'];

export function validarRolEmpleado(rol: unknown): asserts rol is RolEmpleado {
  if (typeof rol !== 'string' || !ROLES_EMPLEADO.includes(rol as RolEmpleado)) {
    throw new AppError('El rol debe ser coordinador o tecnico', 400);
  }
}

export function validarCamposUsuarioManual(
  data: Partial<CreateUsuarioDTO> & { password?: unknown }
): CreateUsuarioDTO {
  if (data.password !== undefined) {
    throw new AppError(
      'No se debe enviar contraseña; el empleado la creará mediante su enlace de activación',
      400
    );
  }

  const campos: Array<[keyof CreateUsuarioDTO, string]> = [
    ['nombre', 'Nombres'],
    ['apellido', 'Apellidos'],
    ['tipo_documento', 'Tipo de documento'],
    ['cedula', 'Número de documento'],
    ['correo', 'Correo electrónico'],
    ['telefono', 'Teléfono'],
    ['rol', 'Rol'],
  ];

  for (const [key, label] of campos) {
    const valor = data[key];
    if (typeof valor !== 'string' || !valor.trim()) {
      throw new AppError(`El campo ${label} es obligatorio`, 400);
    }
  }

  const correo = data.correo!.trim().toLowerCase();
  if (!isEmail(correo)) {
    throw new AppError('El formato del correo electrónico no es válido', 400);
  }

  validarRolEmpleado(data.rol);

  return {
    nombre: data.nombre!.trim(),
    apellido: data.apellido!.trim(),
    tipo_documento: data.tipo_documento!.trim().toUpperCase(),
    cedula: data.cedula!.trim(),
    correo,
    telefono: data.telefono!.trim(),
    rol: data.rol,
  };
}

export async function verificarUnicidadCorreoYDocumento(
  correo: string,
  tipoDocumento: string,
  cedula: string,
  excluirUsuarioId?: string
): Promise<void> {
  const existeCorreo = await Usuario.findOne({
    where: {
      correo,
      ...(excluirUsuarioId ? { id: { [Op.ne]: excluirUsuarioId } } : {}),
    },
  });
  if (existeCorreo) {
    throw new AppError('Ya existe un usuario registrado con ese correo electrónico', 409);
  }

  const existeDocumento = await Usuario.findOne({
    where: {
      tipo_documento: tipoDocumento,
      cedula,
      ...(excluirUsuarioId ? { id: { [Op.ne]: excluirUsuarioId } } : {}),
    },
  });
  if (existeDocumento) {
    throw new AppError(
      `Ya existe un usuario registrado con el documento ${tipoDocumento} ${cedula}`,
      409
    );
  }
}
