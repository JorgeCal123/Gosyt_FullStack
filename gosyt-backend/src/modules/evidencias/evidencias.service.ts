import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from '../../core/utils/cloudinary';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AsignacionTarea, Tarea } from '../tareas/tareas.model';
import { AuthUserContext } from '../tareas/tareas.service';
import { Archivo, Evidencia } from './evidencias.model';
import { ArchivoInputDTO, CreateEvidenciaDTO, UpdateEvidenciaDTO } from './evidencias.dto';

const notificacionesService = new NotificacionesService();

const MAX_FOTOS = 20;
const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.mov',
  '.webm',
  '.pdf',
  '.doc',
  '.docx',
]);

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'evidencias');

export class EvidenciasService {
  private async verificarTareaYAcceso(tareaId: string, user: AuthUserContext) {
    if (!isUuid(tareaId)) throw new AppError('Tarea no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const tarea = await Tarea.findOne({ where: { id: tareaId, empresa_id: user.empresa_id } });
    if (!tarea) throw new AppError('Tarea no encontrada', 404);

    if (user.rol === 'tecnico') {
      const asignado = await AsignacionTarea.findOne({
        where: { tarea_id: tarea.id, tecnico_id: user.id },
      });
      if (!asignado) {
        throw new AppError('No estás asignado a esta tarea', 403);
      }
    }

    return tarea;
  }

  private async verificarTecnicoLider(tareaId: string, user: AuthUserContext): Promise<Tarea> {
    const tarea = await this.verificarTareaYAcceso(tareaId, user);
    if (user.rol !== 'tecnico') {
      throw new AppError('Solo el técnico líder asignado puede crear o editar evidencias', 403);
    }

    const esLider = await AsignacionTarea.findOne({
      where: { tarea_id: tarea.id, tecnico_id: user.id, es_lider: true },
    });
    if (!esLider) {
      throw new AppError(
        'Solo el técnico líder de esta tarea puede crear o modificar evidencias',
        403
      );
    }

    return tarea;
  }

  private async procesarArchivosSubidos(
    files: Express.Multer.File[] | undefined,
    archivosJson: ArchivoInputDTO[] | undefined,
    rutaSimple?: string,
    tipoSimple?: string
  ) {
    const validos: Array<Omit<ArchivoInputDTO, 'nombre_interno'> & { nombre_interno: string }> = [];
    const rechazados: Array<{ nombre: string; motivo: string }> = [];

    if (files && files.length > 0) {
      const usarCloudinary = isCloudinaryConfigured();
      if (!usarCloudinary && !fs.existsSync(UPLOAD_DIR)) {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      }

      for (const file of files) {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext)) {
          rechazados.push({
            nombre: file.originalname,
            motivo: `Extensión no permitida (${ext || 'sin extensión'})`,
          });
          continue;
        }
        if (validos.length >= MAX_FOTOS) {
          rechazados.push({
            nombre: file.originalname,
            motivo: `Se superó el límite de ${MAX_FOTOS} archivos por carga`,
          });
          continue;
        }

        if (usarCloudinary) {
          const uploaded = await uploadBufferToCloudinary(file.buffer, {
            folder: 'gosyt/evidencias',
            resourceType: 'auto',
          });
          validos.push({
            nombre_original: file.originalname,
            nombre_interno: uploaded.publicId,
            tipo_mime: file.mimetype || 'application/octet-stream',
            extension: ext.replace('.', ''),
            tamano: file.size,
            ruta_url: uploaded.url,
          });
        } else {
          const nombreInterno = `${crypto.randomUUID()}${ext}`;
          const rutaFisica = path.join(UPLOAD_DIR, nombreInterno);
          fs.writeFileSync(rutaFisica, file.buffer);

          validos.push({
            nombre_original: file.originalname,
            nombre_interno: nombreInterno,
            tipo_mime: file.mimetype || 'application/octet-stream',
            extension: ext.replace('.', ''),
            tamano: file.size,
            ruta_url: `/uploads/evidencias/${nombreInterno}`,
          });
        }
      }
    }

    if (Array.isArray(archivosJson)) {
      for (const item of archivosJson) {
        if (!item.ruta_url?.trim()) {
          rechazados.push({ nombre: item.nombre_original || 'archivo', motivo: 'Falta ruta_url' });
          continue;
        }
        const nombreOrig = item.nombre_original?.trim() || path.basename(item.ruta_url);
        const ext = (item.extension || path.extname(nombreOrig).replace('.', '') || 'jpg').toLowerCase();
        validos.push({
          nombre_original: nombreOrig,
          nombre_interno: item.nombre_interno || `${crypto.randomUUID()}.${ext}`,
          tipo_mime: item.tipo_mime || 'image/jpeg',
          extension: ext,
          tamano: item.tamano ?? 0,
          ruta_url: item.ruta_url.trim(),
        });
      }
    }

    if (validos.length === 0 && rutaSimple?.trim()) {
      const nombreOrig = path.basename(rutaSimple.trim());
      const ext = path.extname(nombreOrig).replace('.', '') || 'file';
      validos.push({
        nombre_original: nombreOrig,
        nombre_interno: `${crypto.randomUUID()}.${ext}`,
        tipo_mime: tipoSimple?.trim() || 'application/octet-stream',
        extension: ext,
        tamano: 0,
        ruta_url: rutaSimple.trim(),
      });
    }

    return { validos, rechazados };
  }

  async listarPorTarea(tareaId: string, user: AuthUserContext) {
    await this.verificarTareaYAcceso(tareaId, user);
    return Evidencia.findAll({
      where: { tarea_id: tareaId, empresa_id: user.empresa_id! },
      include: [
        { association: 'tecnico', attributes: ['id', 'nombre', 'apellido', 'correo'] },
        { association: 'archivos' },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  /**
   * Crea evidencia (solo Técnico Líder).
   * Soporta descripción opcional y múltiples archivos (fotos, videos, PDF, Word).
   * TAR_ACT_05: Si la tarea está Pendiente, cambia automáticamente a En proceso.
   */
  async crear(
    tareaId: string,
    data: Partial<CreateEvidenciaDTO>,
    user: AuthUserContext,
    files?: Express.Multer.File[]
  ) {
    const tarea = await this.verificarTecnicoLider(tareaId, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('No se pueden registrar evidencias en una tarea finalizada', 409);
    }

    const { validos, rechazados } = await this.procesarArchivosSubidos(
      files,
      data.archivos,
      data.ruta_archivo,
      data.tipo_archivo
    );

    const textoReporte = data.descripcion?.trim() || data.comentario?.trim() || null;
    if (!textoReporte && validos.length === 0) {
      throw new AppError(
        'Debes incluir una descripción o al menos un archivo válido en la evidencia',
        400
      );
    }

    const resultado = await sequelize.transaction(async (t) => {
      const evidencia = await Evidencia.create(
        {
          tarea_id: tarea.id,
          tecnico_id: user.id,
          empresa_id: tarea.empresa_id,
          descripcion: textoReporte,
          comentario: data.comentario?.trim() ?? textoReporte,
          ruta_archivo: validos[0]?.ruta_url ?? null,
          tipo_archivo: validos[0]?.tipo_mime ?? data.tipo_archivo?.trim() ?? null,
        },
        { transaction: t }
      );

      if (validos.length > 0) {
        await Archivo.bulkCreate(
          validos.map((a) => ({
            evidencia_id: evidencia.id,
            nombre_original: a.nombre_original,
            nombre_interno: a.nombre_interno,
            tipo_mime: a.tipo_mime || 'application/octet-stream',
            extension: a.extension || 'bin',
            tamano: a.tamano ?? 0,
            ruta_url: a.ruta_url,
            estado: 'Activo' as const,
          })),
          { transaction: t }
        );
      }

      if (tarea.estado === 'Pendiente') {
        await tarea.update({ estado: 'En proceso' }, { transaction: t });

        const asignaciones = await AsignacionTarea.findAll({
          attributes: ['tecnico_id'],
          where: { tarea_id: tarea.id },
          transaction: t,
          raw: true,
        });
        const destinatarios = [tarea.coordinador_id, ...asignaciones.map((a) => a.tecnico_id)];

        await notificacionesService.crearMultiples(
          {
            usuario_ids: destinatarios,
            empresa_id: tarea.empresa_id,
            tarea_id: tarea.id,
            tipo: 'TAREA_EN_PROCESO',
            titulo: 'Tarea iniciada automáticamente',
            mensaje: `La tarea "${tarea.titulo}" pasó a En proceso tras el registro de su primera evidencia.`,
          },
          t
        );
      }

      return evidencia;
    });

    const evidenciaCompleta = await Evidencia.findByPk(resultado.id, {
      include: [
        { association: 'tecnico', attributes: ['id', 'nombre', 'apellido', 'correo'] },
        { association: 'archivos' },
      ],
    });

    return {
      evidencia: evidenciaCompleta,
      tarea_estado: tarea.estado,
      archivos_rechazados: rechazados,
    };
  }

  /**
   * Editar evidencia existente (solo Técnico Líder; bloqueado en tareas Finalizadas).
   */
  async actualizar(
    evidenciaId: string,
    data: Partial<UpdateEvidenciaDTO>,
    user: AuthUserContext,
    files?: Express.Multer.File[]
  ) {
    if (!isUuid(evidenciaId)) throw new AppError('Evidencia no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const evidencia = await Evidencia.findOne({
      where: { id: evidenciaId, empresa_id: user.empresa_id },
    });
    if (!evidencia) throw new AppError('Evidencia no encontrada', 404);

    const tarea = await this.verificarTecnicoLider(evidencia.tarea_id, user);
    if (tarea.estado === 'Finalizada') {
      throw new AppError('No se pueden modificar evidencias de una tarea finalizada', 409);
    }

    const { validos, rechazados } = await this.procesarArchivosSubidos(files, data.archivos);

    await sequelize.transaction(async (t) => {
      await evidencia.update(
        {
          ...(data.descripcion !== undefined && { descripcion: data.descripcion.trim() }),
          ...(data.comentario !== undefined && { comentario: data.comentario.trim() }),
          ...(validos[0] && !evidencia.ruta_archivo ? { ruta_archivo: validos[0].ruta_url } : {}),
        },
        { transaction: t }
      );

      if (validos.length > 0) {
        await Archivo.bulkCreate(
          validos.map((a) => ({
            evidencia_id: evidencia.id,
            nombre_original: a.nombre_original,
            nombre_interno: a.nombre_interno,
            tipo_mime: a.tipo_mime || 'application/octet-stream',
            extension: a.extension || 'bin',
            tamano: a.tamano ?? 0,
            ruta_url: a.ruta_url,
            estado: 'Activo' as const,
          })),
          { transaction: t }
        );
      }
    });

    const actualizada = await Evidencia.findByPk(evidencia.id, {
      include: [
        { association: 'tecnico', attributes: ['id', 'nombre', 'apellido', 'correo'] },
        { association: 'archivos' },
      ],
    });

    return { evidencia: actualizada, archivos_rechazados: rechazados };
  }

  async eliminar(evidenciaId: string, user: AuthUserContext) {
    if (!isUuid(evidenciaId)) throw new AppError('Evidencia no encontrada', 404);
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);

    const evidencia = await Evidencia.findOne({
      where: { id: evidenciaId, empresa_id: user.empresa_id },
    });
    if (!evidencia) throw new AppError('Evidencia no encontrada', 404);

    const tarea = await Tarea.findByPk(evidencia.tarea_id);
    if (tarea?.estado === 'Finalizada') {
      throw new AppError('No se pueden eliminar evidencias de una tarea finalizada', 409);
    }

    if (user.rol === 'tecnico') {
      const esLider = await AsignacionTarea.findOne({
        where: { tarea_id: evidencia.tarea_id, tecnico_id: user.id, es_lider: true },
      });
      if (!esLider || evidencia.tecnico_id !== user.id) {
        throw new AppError('Solo el técnico líder autor o el coordinador pueden eliminar evidencias', 403);
      }
    }

    await evidencia.destroy();
    return { message: 'Evidencia eliminada correctamente' };
  }
}
