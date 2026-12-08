import { Request, Response, NextFunction } from 'express';
import { EvidenciasService } from './evidencias.service';

const service = new EvidenciasService();

export class EvidenciasController {
  async listarPorTarea(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listarPorTarea(String(req.params.tareaId), req.user!));
    } catch (error) {
      next(error);
    }
  }

  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      const files = Array.isArray(req.files) ? req.files : undefined;
      res
        .status(201)
        .json(await service.crear(String(req.params.tareaId), req.body ?? {}, req.user!, files));
    } catch (error) {
      next(error);
    }
  }

  async actualizar(req: Request, res: Response, next: NextFunction) {
    try {
      const files = Array.isArray(req.files) ? req.files : undefined;
      res.json(
        await service.actualizar(String(req.params.id), req.body ?? {}, req.user!, files)
      );
    } catch (error) {
      next(error);
    }
  }

  async eliminar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.eliminar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }
}
