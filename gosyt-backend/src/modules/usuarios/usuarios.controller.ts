import { Request, Response, NextFunction } from 'express';
import { UsuarioService } from './usuarios.service';
import { UsuarioImportacionService } from './services/usuario-importacion.service';
import { env } from '../../config/env';

const service = new UsuarioService();
const importacionService = new UsuarioImportacionService();

export class UsuarioController {
  // ---- Cupos ----
  // Consulta los cupos usados y disponibles según el plan de la empresa
  async obtenerCupos(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.obtenerCupos(req.user!.empresa_id));
    } catch (error) {
      next(error);
    }
  }

  // ---- Proceso 1: Registro Manual & Gestión ----
  // Registra un nuevo empleado manualmente en estado pendiente de activación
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

  // Lista los usuarios de la empresa con filtros opcionales de rol y estado
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const rol = typeof req.query.rol === 'string' ? req.query.rol : undefined;
      const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
      res.json(await service.findAll(req.user!.empresa_id, req.user!.rol, { rol, estado }));
    } catch (error) {
      next(error);
    }
  }

  // Obtiene el detalle de un usuario por su ID dentro de la empresa
  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(
        await service.findById(String(req.params.id), req.user!.empresa_id, req.user!.rol)
      );
    } catch (error) {
      next(error);
    }
  }

  // Actualiza los datos básicos de un usuario de la empresa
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

  // Cambia el rol de un usuario validando los cupos del plan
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
  // Genera y reenvía un nuevo token de activación al correo del usuario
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

  // Habilita o inhabilita el acceso de un usuario de la empresa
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

  // Inactiva un usuario (borrado lógico) dentro de la empresa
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

  // Habilita de forma masiva múltiples usuarios seleccionados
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
  // Descarga la plantilla Excel modelo para carga masiva de usuarios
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

  // Lee y valida las filas de un archivo Excel cargado para importación
  async validarExcel(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await importacionService.procesarYValidarExcel(req.file, req.user!.empresa_id!));
    } catch (error) {
      next(error);
    }
  }

  // Revalida en línea las filas editadas antes de confirmar la importación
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

  // Confirma e inserta el lote de usuarios válidos desde la importación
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

  // Lista los borradores de importación con errores pendientes de corregir
  async listarBorradores(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await importacionService.listarBorradores(req.user!.empresa_id!));
    } catch (error) {
      next(error);
    }
  }

  // Edita los campos de un borrador de importación para corregir errores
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

  // Convierte un borrador ya corregido en un usuario real de la empresa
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

  // Elimina un borrador de importación descartado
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
