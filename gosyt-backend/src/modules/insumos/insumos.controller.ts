import { Request, Response, NextFunction } from 'express';
import { InsumosService } from './insumos.service';

const service = new InsumosService();

export class InsumosController {
  // Lista las solicitudes de insumos asociadas a una tarea
  async listarPorTarea(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listarPorTarea(String(req.params.tareaId), req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Crea una nueva solicitud de insumos para la tarea (solo técnico líder)
  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(String(req.params.tareaId), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Permite al técnico líder modificar su solicitud antes de ser revisada
  async editarPorLider(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.editarPorLider(String(req.params.id), req.body ?? {}, req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Aprueba o rechaza la solicitud de insumos (rol coordinador)
  async revisarPorCoordinador(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.revisarPorCoordinador(String(req.params.id), req.body ?? {}, req.user!)
      );
    } catch (error) {
      next(error);
    }
  }

  // Actualiza el estado de despacho o entrega de los insumos aprobados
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
