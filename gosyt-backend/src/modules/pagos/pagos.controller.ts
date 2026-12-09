import { Request, Response, NextFunction } from 'express';
import { PagosService } from './pagos.service';

const service = new PagosService();

export class PagosController {
  // Lista el historial de pagos según el rol (Owner o Admin de empresa)
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.listar(req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Inicia una suscripción o renovación de plan para la empresa autenticada
  async iniciarSuscripcion(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(
        await service.iniciarSuscripcion(
          String(req.body?.plan_id),
          req.body?.usuarios_mantener_ids,
          req.user!
        )
      );
    } catch (error) {
      next(error);
    }
  }

  // Confirma o rechaza el pago simulado y activa el plan si fue aprobado
  async confirmar(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = req.body?.resultado === 'Rechazado' ? 'Rechazado' : 'Aprobado';
      const empresaCheck = req.user!.rol === 'owner_gosyt' ? undefined : req.user!.empresa_id!;
      res.json(
        await service.confirmarPago(
          String(req.params.id),
          resultado,
          req.body?.usuarios_mantener_ids,
          empresaCheck
        )
      );
    } catch (error) {
      next(error);
    }
  }

  // Inicia el registro y compra pública de un plan para una empresa nueva
  async iniciarCompraPublica(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json(await service.iniciarCompraPublica(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  }

  // Confirma el pago público simulado y crea la empresa con su administrador
  async confirmarCompraPublica(req: Request, res: Response, next: NextFunction) {
    try {
      const resultado = req.body?.resultado === 'Rechazado' ? 'Rechazado' : 'Aprobado';
      res.json(await service.confirmarCompraPublica(String(req.params.id), resultado));
    } catch (error) {
      next(error);
    }
  }
}
