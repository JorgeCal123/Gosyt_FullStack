import { Request, Response, NextFunction } from 'express';
import { SolicitudService } from './solicitudes.service';

const service = new SolicitudService();

export class SolicitudController {
  // Pública: registra una nueva solicitud de acceso para una empresa
  async crear(req: Request, res: Response, next: NextFunction) {
    try {
      const solicitud = await service.crear(req.body ?? {});
      res.status(201).json({
        message: 'Solicitud recibida. Te contactaremos cuando sea revisada.',
        id: solicitud._id,
      });
    } catch (error) {
      next(error);
    }
  }

  // Lista todas las solicitudes de empresas (filtrando opcionalmente por estado)
  async listar(req: Request, res: Response, next: NextFunction) {
    try {
      const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
      res.json(await service.listar(estado));
    } catch (error) {
      next(error);
    }
  }

  // Aprueba una solicitud, crea la empresa en periodo de prueba y genera su admin
  async aceptar(req: Request, res: Response, next: NextFunction) {
    try {
      const { empresa, admin, token_activacion, correo_enviado } = await service.aceptar(
        String(req.params.id)
      );
      res.json({
        message: 'Solicitud aceptada. Empresa y administrador creados.',
        empresa,
        admin,
        token_activacion,
        correo_enviado,
      });
    } catch (error) {
      next(error);
    }
  }

  // Marca una solicitud de empresa como rechazada
  async rechazar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.rechazar(String(req.params.id)));
    } catch (error) {
      next(error);
    }
  }

  // Elimina una solicitud específica que ya haya sido rechazada
  async eliminarRechazada(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.eliminarRechazada(String(req.params.id)));
    } catch (error) {
      next(error);
    }
  }

  // Elimina todas las solicitudes en estado rechazada
  async eliminarTodasRechazadas(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.eliminarTodasRechazadas());
    } catch (error) {
      next(error);
    }
  }
}
