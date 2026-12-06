import { Transaction } from 'sequelize';
import { AppError } from '../../../core/errors/AppError';
import { generateActivationToken } from '../../../core/utils/token';
import { sendActivationEmail } from '../../../core/utils/mailer';
import { Usuario } from '../usuarios.model';

export class UsuarioActivacionService {
  /**
   * Genera un token único de activación con vigencia de 3 días (72h)
   * y almacena únicamente su hash SHA-256 en el usuario.
   */
  prepararTokenActivacion() {
    return generateActivationToken();
  }

  /**
   * Envía el correo de activación mediante nodemailer (con respaldo en consola si falta SMTP).
   */
  notificarEnvioCorreo(
    correo: string,
    token: string,
    extra?: {
      nombre?: string;
      nombreEmpresa?: string;
      rol?: string;
      expiresAt?: Date | string;
    }
  ): void {
    void sendActivationEmail({
      to: correo,
      nombre: extra?.nombre || correo,
      nombreEmpresa: extra?.nombreEmpresa,
      rol: extra?.rol,
      expiresAt: extra?.expiresAt,
      token,
      tipo: 'usuario',
    });
  }

  /**
   * Reenvía el enlace de activación a un usuario en estado PENDIENTE_CREACION,
   * invalidando cualquier token previo y otorgando 3 días nuevos de vigencia.
   */
  async regenerarTokenYReenviar(
    usuario: Usuario,
    transaction?: Transaction
  ): Promise<{ token_activacion: string; token_expiracion: Date }> {
    if (usuario.estado_habilitacion !== 'Activo') {
      throw new AppError(
        'No se puede reenviar activación a un usuario Inactivo. Actívalo primero.',
        409
      );
    }
    if (usuario.estado_credenciales !== 'PENDIENTE_CREACION') {
      throw new AppError('El usuario ya completó la creación de su contraseña.', 409);
    }

    const { token, tokenHash, expiresAt } = this.prepararTokenActivacion();

    await usuario.update(
      {
        token_seguridad: tokenHash,
        token_expiracion: expiresAt,
      },
      { transaction }
    );

    this.notificarEnvioCorreo(usuario.correo, token, {
      nombre: `${usuario.nombre} ${usuario.apellido}`.trim(),
      rol: usuario.rol,
      expiresAt,
    });

    return {
      token_activacion: token,
      token_expiracion: expiresAt,
    };
  }
}
