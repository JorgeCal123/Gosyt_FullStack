import { Request, Response, NextFunction } from 'express';
import { PlanesService } from './planes.service';

const service = new PlanesService();

export class PlanesController {
  async listarPublicos(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listarPublicos());
    } catch (error) {
      next(error);
    }
  }

  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listar(req.user!.rol));
    } catch (error) {
      next(error);
    }
  }

  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  async actualizar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.actualizar(String(req.params.id), req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  async verificarDowngrade(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.verificarImpactoCambioPlan(
          req.user!.empresa_id!,
          String(req.params.id)
        )
      );
    } catch (error) {
      next(error);
    }
  }
}
