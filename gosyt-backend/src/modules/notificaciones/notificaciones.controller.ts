import { Request, Response, NextFunction } from 'express';
import { NotificacionesService } from './notificaciones.service';

const service = new NotificacionesService();

export class NotificacionesController {
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      const noLeidas = req.query.no_leidas === 'true';
      res.json(await service.listarPorUsuario(req.user!.id, noLeidas));
    } catch (error) {
      next(error);
    }
  }

  async marcarLeida(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.marcarLeida(String(req.params.id), req.user!.id));
    } catch (error) {
      next(error);
    }
  }

  async marcarTodasLeidas(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.marcarTodasLeidas(req.user!.id));
    } catch (error) {
      next(error);
    }
  }
}
