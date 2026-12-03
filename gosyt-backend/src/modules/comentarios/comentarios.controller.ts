import { Request, Response, NextFunction } from 'express';
import { ComentariosService } from './comentarios.service';

const service = new ComentariosService();

export class ComentariosController {
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      const entidad_tipo = typeof req.query.entidad_tipo === 'string' ? req.query.entidad_tipo : undefined;
      const entidad_id = typeof req.query.entidad_id === 'string' ? req.query.entidad_id : undefined;
      res.json(
        await service.listar(String(req.params.tareaId), req.user!, { entidad_tipo, entidad_id })
      );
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

  async eliminar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.eliminar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }
}
