import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Usuario } from '../usuarios/usuarios.model';
import { Empresa } from '../empresas/empresa.model';
import { comparePassword, hashPassword } from '../../core/utils/hash';
import { signToken } from '../../core/utils/jwt';
import { generateActivationToken, hashToken } from '../../core/utils/token';
import { isEmail } from '../../core/utils/validators';
import { sendPasswordResetEmail } from '../../core/utils/mailer';
import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from '../../core/utils/cloudinary';
import { AppError } from '../../core/errors/AppError';
import { Rol } from '../../core/permissions/permissions';
import {
  ActivateDTO,
  ChangePasswordDTO,
  ForgotPasswordDTO,
  LoginDTO,
  UpdateProfileDTO,
} from './auth.dto';

const MIN_PASSWORD_LENGTH = 8;

export class AuthService {
  async login(data: Partial<LoginDTO>) {
    if (!data.correo || !data.password) {
      throw new AppError('Correo y contraseña son obligatorios', 400);
    }
    const correo = data.correo.trim().toLowerCase();
    if (!isEmail(correo)) {
      throw new AppError('El formato del correo no es válido', 400);
    }

    const usuario = await Usuario.findOne({ where: { correo } });
    if (!usuario) throw new AppError('usuario no encontrado', 401);

    const passwordValida = await comparePassword(data.password, usuario.password_hash);
    if (!passwordValida) throw new AppError('contraseña incorrecta', 401);

    if (usuario.estado_habilitacion !== 'Activo') {
      throw new AppError(
        'Tu cuenta se encuentra inactiva. Contacta al administrador de tu empresa.',
        403
      );
    }

    if (usuario.estado_credenciales === 'PENDIENTE_CREACION') {
      throw new AppError(
        'Debes completar la creación de tu contraseña antes de iniciar sesión.',
        403
      );
    }

    await this.validarVigenciaPlan(usuario.rol, usuario.empresa_id);

    const token = signToken({
      id: usuario.id,
      rol: usuario.rol as Rol,
      empresa_id: usuario.empresa_id,
    });

    const { password_hash, token_seguridad, token_expiracion, ...usuarioSeguro } = usuario.toJSON();
    return { token, usuario: usuarioSeguro };
  }

  private async validarVigenciaPlan(rol: string, empresa_id: string | null) {
    if (rol === 'owner_gosyt' || rol === 'admin_empresa') return;

    if (!empresa_id) {
      throw new AppError('Usuario sin empresa asociada', 403);
    }

    const empresa = await Empresa.findByPk(empresa_id);
    const planVencido =
      !empresa ||
      empresa.estado !== 'Activa' ||
      (empresa.trialExpiresAt && new Date(empresa.trialExpiresAt) < new Date());

    if (planVencido) {
      throw new AppError(
        'El plan de tu empresa se encuentra vencido. Contacta al administrador que contrató el servicio para restablecer el acceso.',
        403
      );
    }
  }

  async activate(data: Partial<ActivateDTO>) {
    const { token_activacion, nueva_password, confirmar_password } = data;

    if (!token_activacion || !nueva_password || !confirmar_password) {
      throw new AppError('Token, contraseña y confirmación son obligatorios', 400);
    }
    if (nueva_password !== confirmar_password) {
      throw new AppError('Las contraseñas no coinciden', 400);
    }
    if (nueva_password.length < MIN_PASSWORD_LENGTH) {
      throw new AppError(
        `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
        400
      );
    }

    const usuario = await Usuario.findOne({
      where: {
        token_seguridad: hashToken(token_activacion),
        estado_credenciales: 'PENDIENTE_CREACION',
      },
    });

    if (!usuario || !usuario.token_expiracion || new Date(usuario.token_expiracion) < new Date()) {
      throw new AppError('El enlace no es válido o ya venció', 400);
    }

    const password_hash = await hashPassword(nueva_password);

    await usuario.update({
      password_hash,
      estado_credenciales: 'CONTRASEÑA_CREADA',
      token_seguridad: null,
      token_expiracion: null,
    });

    return { message: 'Contraseña creada correctamente. Ya puedes iniciar sesión.' };
  }

  async getActivationPreview(token: string) {
    if (!token?.trim()) {
      throw new AppError('El token de activación es obligatorio', 400);
    }

    const usuario = await Usuario.findOne({
      where: {
        token_seguridad: hashToken(token.trim()),
        estado_credenciales: 'PENDIENTE_CREACION',
      },
      include: [
        {
          association: 'empresa',
          attributes: ['nombre', 'correo_contacto', 'telefono', 'estado', 'plan'],
        },
      ],
    });

    if (!usuario || !usuario.token_expiracion || new Date(usuario.token_expiracion) < new Date()) {
      throw new AppError('El token no es válido o ya venció', 404);
    }

    const empresa = (usuario as unknown as { empresa?: Empresa | null }).empresa ?? null;
    return {
      usuario: {
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        correo: usuario.correo,
        telefono: usuario.telefono,
        rol: usuario.rol,
      },
      empresa: empresa
        ? {
            nombre: empresa.nombre,
            correo_contacto: empresa.correo_contacto,
            telefono: empresa.telefono,
            estado: empresa.estado,
            plan: empresa.plan,
          }
        : null,
    };
  }

  async forgotPassword(data: Partial<ForgotPasswordDTO>) {
    if (!data.correo?.trim()) {
      throw new AppError('El correo electrónico es obligatorio', 400);
    }
    const correo = data.correo.trim().toLowerCase();
    if (!isEmail(correo)) {
      throw new AppError('El formato del correo no es válido', 400);
    }

    const usuario = await Usuario.findOne({ where: { correo } });
    if (!usuario || usuario.estado_habilitacion !== 'Activo') {
      return {
        message:
          'Si el correo existe en GoSYT, recibirás un enlace para restablecer tu contraseña.',
      };
    }

    const { token, tokenHash, expiresAt } = generateActivationToken();
    await usuario.update({
      token_seguridad: tokenHash,
      token_expiracion: expiresAt,
    });

    await sendPasswordResetEmail({ to: correo, token });

    return {
      message:
        'Si el correo existe en GoSYT, recibirás un enlace para restablecer tu contraseña.',
      token_recuperacion: token,
    };
  }

  async resetPassword(data: Partial<ActivateDTO>) {
    const { token_activacion, nueva_password, confirmar_password } = data;
    if (!token_activacion || !nueva_password || !confirmar_password) {
      throw new AppError('Token, contraseña y confirmación son obligatorios', 400);
    }
    if (nueva_password !== confirmar_password) {
      throw new AppError('Las contraseñas no coinciden', 400);
    }
    if (nueva_password.length < MIN_PASSWORD_LENGTH) {
      throw new AppError(
        `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
        400
      );
    }

    const usuario = await Usuario.findOne({
      where: { token_seguridad: hashToken(token_activacion) },
    });

    if (!usuario || !usuario.token_expiracion || new Date(usuario.token_expiracion) < new Date()) {
      throw new AppError('El enlace de recuperación no es válido o ya venció', 400);
    }

    const password_hash = await hashPassword(nueva_password);
    await usuario.update({
      password_hash,
      estado_credenciales: 'CONTRASEÑA_CREADA',
      token_seguridad: null,
      token_expiracion: null,
    });

    return { message: 'Contraseña restablecida correctamente. Ya puedes iniciar sesión.' };
  }

  async changePassword(userId: string, data: Partial<ChangePasswordDTO>) {
    const { password_actual, nueva_password, confirmar_password } = data;
    if (!password_actual || !nueva_password || !confirmar_password) {
      throw new AppError('Debes proporcionar tu contraseña actual, nueva y confirmación', 400);
    }
    if (nueva_password !== confirmar_password) {
      throw new AppError('Las contraseñas nuevas no coinciden', 400);
    }
    if (nueva_password.length < MIN_PASSWORD_LENGTH) {
      throw new AppError(
        `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
        400
      );
    }

    const usuario = await Usuario.findByPk(userId);
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    const valida = await comparePassword(password_actual, usuario.password_hash);
    if (!valida) throw new AppError('La contraseña actual es incorrecta', 401);

    const password_hash = await hashPassword(nueva_password);
    await usuario.update({ password_hash, mustChangePassword: false });

    return { message: 'Contraseña actualizada correctamente.' };
  }

  async updateProfile(userId: string, data: UpdateProfileDTO) {
    const usuario = await Usuario.findByPk(userId, {
      attributes: { exclude: ['password_hash', 'token_seguridad', 'token_expiracion'] },
      include: [{ association: 'empresa' }],
    });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    if (data.avatar_url === null && usuario.avatarPublicId) {
      await deleteFromCloudinary(usuario.avatarPublicId, 'image');
    }

    await usuario.update({
      ...(data.nombre !== undefined && data.nombre.trim() && { nombre: data.nombre.trim() }),
      ...(data.apellido !== undefined && data.apellido.trim() && { apellido: data.apellido.trim() }),
      ...(data.telefono !== undefined && data.telefono.trim() && { telefono: data.telefono.trim() }),
      ...(data.cedula !== undefined && { cedula: data.cedula.trim() }),
      ...(data.tipo_documento !== undefined && {
        tipo_documento: data.tipo_documento.trim().toUpperCase(),
      }),
      ...(data.avatar_url !== undefined && {
        avatar_url: data.avatar_url,
        ...(data.avatar_url === null ? { avatarPublicId: null } : {}),
      }),
    });

    return usuario;
  }

  async uploadAvatar(userId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new AppError('Debes adjuntar una imagen para tu foto de perfil', 400);
    }
    if (!file.mimetype.startsWith('image/')) {
      throw new AppError('El archivo debe ser una imagen válida (JPG, PNG, WEBP, etc.)', 400);
    }

    const usuario = await Usuario.findByPk(userId, {
      attributes: { exclude: ['password_hash', 'token_seguridad', 'token_expiracion'] },
      include: [{ association: 'empresa' }],
    });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);

    if (isCloudinaryConfigured()) {
      if (usuario.avatarPublicId) {
        await deleteFromCloudinary(usuario.avatarPublicId, 'image');
      }
      const uploaded = await uploadBufferToCloudinary(file.buffer, {
        folder: 'gosyt/avatars',
        resourceType: 'image',
      });
      await usuario.update({
        avatar_url: uploaded.url,
        avatarPublicId: uploaded.publicId,
      });
      return usuario;
    }

    const avatarsDir = path.resolve(process.cwd(), 'uploads', 'avatars');
    if (!fs.existsSync(avatarsDir)) {
      fs.mkdirSync(avatarsDir, { recursive: true });
    }
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const fileName = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(avatarsDir, fileName), file.buffer);

    await usuario.update({
      avatar_url: `/uploads/avatars/${fileName}`,
      avatarPublicId: null,
    });
    return usuario;
  }

  async me(userId: string) {
    const usuario = await Usuario.findByPk(userId, {
      attributes: { exclude: ['password_hash', 'token_seguridad', 'token_expiracion'] },
      include: [{ association: 'empresa' }],
    });
    if (!usuario) throw new AppError('Usuario no encontrado', 404);
    return usuario;
  }
}
