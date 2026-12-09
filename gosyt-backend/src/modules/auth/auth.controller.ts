import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { env } from '../../config/env';

const service = new AuthService();

export class AuthController {
  // Inicia sesión con correo y contraseña y devuelve el token JWT
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.login(req.body ?? {});
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  // Activa la cuenta del usuario con su token y guarda su contraseña inicial
  async activate(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.activate(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Consulta los datos básicos del usuario antes de activar su cuenta
  async activationPreview(req: Request, res: Response, next: NextFunction) {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      res.json(await service.getActivationPreview(token));
    } catch (error) {
      next(error);
    }
  }

  // Envía un correo con token de recuperación de contraseña
  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.forgotPassword(req.body ?? {});
      res.json({
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  // Restablece la contraseña usando el token de recuperación
  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.resetPassword(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Cambia la contraseña del usuario autenticado
  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.changePassword(req.user!.id, req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Actualiza los datos personales del perfil del usuario autenticado
  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.updateProfile(req.user!.id, req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Sube o reemplaza la foto de avatar del usuario en Cloudinary
  async uploadAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.uploadAvatar(req.user!.id, req.file));
    } catch (error) {
      next(error);
    }
  }

  // Devuelve la información del perfil del usuario autenticado
  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const usuario = await service.me(req.user!.id);
      res.json(usuario);
    } catch (error) {
      next(error);
    }
  }
}
