import { Request, Response, NextFunction } from 'express';
import { PlanesService } from './planes.service';

const service = new PlanesService();

export class PlanesController {
  // Lista los planes disponibles para vista pública (sin autenticación)
  async listarPublicos(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listarPublicos());
    } catch (error) {
      next(error);
    }
  }

  // Lista los planes visibles según el rol del usuario autenticado
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listar(req.user!.rol));
    } catch (error) {
      next(error);
    }
  }

  // Crea un nuevo plan comercial (solo Owner)
  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.crear(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Actualiza los datos o límites de un plan existente
  async actualizar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.actualizar(String(req.params.id), req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Evalúa si cambiar a otro plan excede los cupos actuales de usuarios de la empresa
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
