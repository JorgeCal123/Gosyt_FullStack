import { Request, Response, NextFunction } from 'express';
import { UsuarioService } from './usuarios.service';
import { UsuarioImportacionService } from './services/usuario-importacion.service';
import { env } from '../../config/env';

const service = new UsuarioService();
const importacionService = new UsuarioImportacionService();

export class UsuarioController {
  // ---- Cupos ----
  async obtenerCupos(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.obtenerCupos(req.user!.empresa_id));
    } catch (error) {
      next(error);
    }
  }

  // ---- Proceso 1: Registro Manual & Gestión ----
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { usuario, token_activacion } = await service.create(
        req.body ?? {},
        req.user!.empresa_id
      );
      res.status(201).json({
        message: 'Empleado registrado en estado Pendiente de activación.',
        usuario,
        ...(env.nodeEnv === 'development' && { token_activacion }),
      });
    } catch (error) {
      next(error);
    }
  }

  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const rol = typeof req.query.rol === 'string' ? req.query.rol : undefined;
      const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
      res.json(await service.findAll(req.user!.empresa_id, req.user!.rol, { rol, estado }));
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.findById(String(req.params.id), req.user!.empresa_id, req.user!.rol)
      );
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.update(
          String(req.params.id),
          req.body ?? {},
          req.user!.empresa_id,
          req.user!.id
        )
      );
    } catch (error) {
      next(error);
    }
  }

  async updateRole(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.updateRole(
          String(req.params.id),
          req.body?.rol,
          req.user!.empresa_id,
          req.user!.id
        )
      );
    } catch (error) {
      next(error);
    }
  }

  // ---- Ciclo de vida: Reenvío, Inactivación/Activación y Upgrade Masivo ----
  async reenviarActivacion(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.reenviarActivacion(
        String(req.params.id),
        req.user!.empresa_id
      );
      res.json({
        message: result.message,
        token_expiracion: result.token_expiracion,
        ...(env.nodeEnv === 'development' && { token_activacion: result.token_activacion }),
      });
    } catch (error) {
      next(error);
    }
  }

  async cambiarEstado(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.cambiarEstadoUsuario(
          String(req.params.id),
          req.body?.estado_habilitacion,
          req.user!.empresa_id,
          req.user!.id
        )
      );
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.cambiarEstadoUsuario(
          String(req.params.id),
          'Inactivo',
          req.user!.empresa_id,
          req.user!.id
        )
      );
    } catch (error) {
      next(error);
    }
  }

  async habilitarMasivo(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.habilitarMasivo(
        req.body?.usuario_ids ?? [],
        req.user!.empresa_id
      );
      res.json({
        message: result.message,
        habilitados: result.habilitados,
        ...(env.nodeEnv === 'development' && { tokens_activacion: result.tokens_activacion }),
      });
    } catch (error) {
      next(error);
    }
  }

  // ---- Proceso 2: Registro Masivo mediante Excel y Borradores ----
  descargarPlantilla(_req: Request, res: Response, next: NextFunction) {
    try {
      const buffer = importacionService.generarPlantillaExcel();
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="plantilla_usuarios_gosyt.xlsx"');
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }

  async validarExcel(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await importacionService.procesarYValidarExcel(req.file, req.user!.empresa_id!));
    } catch (error) {
      next(error);
    }
  }

  async revalidarFilas(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await importacionService.revalidarFilasEnLinea(
          req.body?.filas ?? [],
          req.user!.empresa_id!
        )
      );
    } catch (error) {
      next(error);
    }
  }

  async confirmarLote(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await importacionService.confirmarLote(
        req.user!.empresa_id!,
        req.body?.filas ?? [],
        req.body?.lote_id
      );
      res.status(201).json({
        ...result,
        tokens_activacion: env.nodeEnv === 'development' ? result.tokens_activacion : undefined,
      });
    } catch (error) {
      next(error);
    }
  }

  async listarBorradores(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await importacionService.listarBorradores(req.user!.empresa_id!));
    } catch (error) {
      next(error);
    }
  }

  async editarBorrador(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await importacionService.editarBorrador(
          String(req.params.borradorId),
          req.body ?? {},
          req.user!.empresa_id!
        )
      );
    } catch (error) {
      next(error);
    }
  }

  async promoverBorrador(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await importacionService.promoverBorrador(
        String(req.params.borradorId),
        req.user!.empresa_id!
      );
      res.json({
        ...result,
        token_activacion: env.nodeEnv === 'development' ? result.token_activacion : undefined,
      });
    } catch (error) {
      next(error);
    }
  }

  async eliminarBorrador(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await importacionService.eliminarBorrador(
          String(req.params.borradorId),
          req.user!.empresa_id!
        )
      );
    } catch (error) {
      next(error);
    }
  }
}
