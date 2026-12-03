import { Request, Response, NextFunction } from 'express';
import { InsumosService } from './insumos.service';

const service = new InsumosService();

export class InsumosController {
  async listarPorTarea(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listarPorTarea(String(req.params.tareaId), req.user!));
    } catch (error) {
      next(error);
    }
  }

  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(String(req.params.tareaId), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  async editarPorLider(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.editarPorLider(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  async revisarPorCoordinador(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.revisarPorCoordinador(String(req.params.id), req.body ?? {}, req.user!)
      );
    } catch (error) {
      next(error);
    }
  }

  async cambiarEstadoDespacho(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.cambiarEstadoDespacho(String(req.params.id), req.body ?? {}, req.user!)
      );
    } catch (error) {
      next(error);
    }
  }
}
