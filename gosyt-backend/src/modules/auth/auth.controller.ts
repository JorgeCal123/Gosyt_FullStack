import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { env } from '../../config/env';

const service = new AuthService();

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.login(req.body ?? {});
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async activate(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.activate(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.forgotPassword(req.body ?? {});
      res.json({
        message: result.message,
        ...(env.nodeEnv === 'development' && result.token_recuperacion
          ? { token_recuperacion: result.token_recuperacion }
          : {}),
      });
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.resetPassword(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.changePassword(req.user!.id, req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.updateProfile(req.user!.id, req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const usuario = await service.me(req.user!.id);
      res.json(usuario);
    } catch (error) {
      next(error);
    }
  }
}
