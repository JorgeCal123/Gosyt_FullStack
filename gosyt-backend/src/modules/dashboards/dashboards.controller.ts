import { Request, Response, NextFunction } from 'express';
import { DashboardsService } from './dashboards.service';

const service = new DashboardsService();

export class DashboardsController {
  async obtener(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.obtenerDashboard(req.user!));
    } catch (error) {
      next(error);
    }
  }
}
