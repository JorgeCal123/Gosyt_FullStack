import { Request, Response, NextFunction } from 'express';
import { ComentariosService } from './comentarios.service';

const service = new ComentariosService();

export class ComentariosController {
  // Lista los comentarios y respuestas asociados a una tarea o evidencia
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

  // Crea un nuevo comentario o respuesta dentro de una tarea
  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(String(req.params.tareaId), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Elimina (marca como eliminado) un comentario existente
  async eliminar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.eliminar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }
}
