import { Request, Response, NextFunction } from 'express';
import { TareasService } from './tareas.service';

const service = new TareasService();

export class TareasController {
  // Lista las tareas de la empresa visibles para el usuario según su rol
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
      const retrasada = typeof req.query.retrasada === 'string' ? req.query.retrasada : undefined;
      res.json(await service.listar(req.user!, { estado, retrasada }));
    } catch (error) {
      next(error);
    }
  }

  // Obtiene el detalle completo de una tarea por su ID
  async obtenerPorId(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.obtenerPorId(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Crea una nueva tarea operativa y asigna su equipo técnico
  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Actualiza los datos generales de una tarea existente
  async actualizar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.actualizar(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Elimina una tarea de la empresa
  async eliminar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.eliminar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Reasigna los técnicos y el técnico líder de una tarea
  async asignarTecnicos(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.asignarTecnicos(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Pausa una tarea en ejecución registrando el motivo y duración estimada
  async pausar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.pausar(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Reanuda una tarea que se encontraba pausada
  async reanudar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.reanudar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Marca la tarea como completada por parte del técnico líder
  async completar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.completar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Devuelve una tarea completada a estado en proceso con un motivo
  async devolver(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.devolverAEnProceso(String(req.params.id), req.body?.motivo, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Finaliza y cierra definitivamente la tarea tras revisar las evidencias
  async finalizar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.finalizar(String(req.params.id), req.user!));
    } catch (error) {
      next(error);
    }
  }
}
