import { Transaction } from 'sequelize';
import { AppError } from '../../../core/errors/AppError';
import { generateActivationToken } from '../../../core/utils/token';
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
   * Simula el envío del correo de activación mientras se conecta un proveedor SMTP real.
   */
  notificarEnvioCorreo(correo: string, token: string): void {
    const enlace = `/activar-cuenta?token=${token}`;
    console.log(`[GoSYT Activación] Enlace para ${correo}: ${enlace}`);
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

    this.notificarEnvioCorreo(usuario.correo, token);

    return {
      token_activacion: token,
      token_expiracion: expiresAt,
    };
  }
}
