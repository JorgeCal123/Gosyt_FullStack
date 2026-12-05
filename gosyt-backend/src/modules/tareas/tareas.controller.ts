import { Request, Response, NextFunction } from 'express';
import { TareasService } from './tareas.service';

const service = new TareasService();

export class TareasController {
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
      const retrasada = typeof req.query.retrasada === 'string' ? req.query.retrasada : undefined;
      res.json(await service.listar(req.user!, { estado, retrasada }));
    } catch (error) {
      next(error);
    }
  }

  async obtenerPorId(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.obtenerPorId(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  async actualizar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.actualizar(String(req.params.id), req.body ?? {}, req.user!));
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

  async asignarTecnicos(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.asignarTecnicos(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  async pausar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.pausar(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  async reanudar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.reanudar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  async completar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.completar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  async devolver(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.devolverAEnProceso(String(req.params.id), req.body?.motivo, req.user!));
    } catch (error) {
      next(error);
    }
  }

  async finalizar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.finalizar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }
}
