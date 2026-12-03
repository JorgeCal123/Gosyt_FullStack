import crypto from 'crypto';
import * as XLSX from 'xlsx';
import { Op, Transaction } from 'sequelize';
import { sequelize } from '../../../config/database';
import { AppError } from '../../../core/errors/AppError';
import { isEmail, isUuid } from '../../../core/utils/validators';
import { BorradorImportacion, Usuario } from '../usuarios.model';
import { FilaImportacionInputDTO, RolEmpleado, UpdateBorradorDTO } from '../usuarios.dto';
import { ROLES_EMPLEADO } from '../usuarios.validation';
import { UsuarioCuposService } from './usuario-cupos.service';
import { UsuarioActivacionService } from './usuario-activacion.service';
import { hashPassword } from '../../../core/utils/hash';

const COLUMNAS_PLANTILLA = [
  'Nombres',
  'Apellidos',
  'Tipo documento',
  'Documento',
  'Correo',
  'Teléfono',
  'Rol',
] as const;

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FILAS_POR_CARGA = 500;

export type ClasificacionFila = 'valido_con_cupo' | 'valido_sin_cupo' | 'con_error';

export interface FilaValidadaDTO {
  fila_origen: number;
  nombres: string;
  apellidos: string;
  tipo_documento: string;
  documento: string;
  correo: string;
  telefono: string;
  rol: string;
  errores: string[];
  clasificacion: ClasificacionFila;
  seleccionado_sugerido: boolean;
}

const cuposService = new UsuarioCuposService();
const activacionService = new UsuarioActivacionService();

export class UsuarioImportacionService {
  /**
   * Etapa 1: Genera la plantilla Excel (.xlsx) estandarizada sin empresa_id ni campos internos.
   */
  generarPlantillaExcel(): Buffer {
    const ejemplo = [
      {
        Nombres: 'Ana',
        Apellidos: 'Torres',
        'Tipo documento': 'CC',
        Documento: '123456789',
        Correo: 'ana@empresa.com',
        Teléfono: '3001234567',
        Rol: 'coordinador',
      },
      {
        Nombres: 'Jorge',
        Apellidos: 'Ramírez',
        'Tipo documento': 'CC',
        Documento: '987654321',
        Correo: 'jorge@empresa.com',
        Teléfono: '3009876543',
        Rol: 'tecnico',
      },
      {
        Nombres: 'Pedro',
        Apellidos: 'García',
        'Tipo documento': 'CC',
        Documento: '456789123',
        Correo: 'pedro@empresa.com',
        Teléfono: '3014567890',
        Rol: 'tecnico',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(ejemplo, {
      header: [...COLUMNAS_PLANTILLA],
    });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Empleados');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  private async validarFilas(filasCrudas: FilaImportacionInputDTO[], empresaId: string) {
    const resumenCupos = await cuposService.obtenerResumenCupos(empresaId);

    const correosExistentes = new Set(
      (await Usuario.findAll({ attributes: ['correo'], raw: true })).map((u) =>
        u.correo.toLowerCase()
      )
    );
    const docsExistentes = new Set(
      (
        await Usuario.findAll({
          attributes: ['tipo_documento', 'cedula'],
          where: { cedula: { [Op.ne]: null } as unknown as string },
          raw: true,
        })
      ).map((u) => `${(u.tipo_documento ?? '').toUpperCase()}::${u.cedula}`)
    );

    const correosEnLote = new Set<string>();
    const docsEnLote = new Set<string>();

    let cupoCoordRestante = resumenCupos.disponibles.coordinador;
    let cupoTecRestante = resumenCupos.disponibles.tecnico;

    const filasValidadas: FilaValidadaDTO[] = filasCrudas.map((fila, idx) => {
      const errores: string[] = [];
      const nombres = String(fila.nombres ?? '').trim();
      const apellidos = String(fila.apellidos ?? '').trim();
      const tipo_documento = String(fila.tipo_documento ?? '').trim().toUpperCase();
      const documento = String(fila.documento ?? '').trim();
      const correo = String(fila.correo ?? '').trim().toLowerCase();
      const telefono = String(fila.telefono ?? '').trim();
      const rol = String(fila.rol ?? '').trim().toLowerCase();

      if (!nombres) errores.push('Nombres es obligatorio');
      if (!apellidos) errores.push('Apellidos es obligatorio');
      if (!tipo_documento) errores.push('Tipo de documento es obligatorio');
      if (!documento) errores.push('Número de documento es obligatorio');
      if (!telefono) errores.push('Teléfono es obligatorio');

      if (!correo) {
        errores.push('Correo es obligatorio');
      } else if (!isEmail(correo)) {
        errores.push('Formato de correo inválido');
      } else {
        if (correosExistentes.has(correo)) {
          errores.push('El correo ya existe en el sistema');
        }
        if (correosEnLote.has(correo)) {
          errores.push('El correo está duplicado en el archivo');
        }
        correosEnLote.add(correo);
      }

      if (tipo_documento && documento) {
        const docKey = `${tipo_documento}::${documento}`;
        if (docsExistentes.has(docKey)) {
          errores.push('El documento ya está registrado en el sistema');
        }
        if (docsEnLote.has(docKey)) {
          errores.push('El documento está duplicado en el archivo');
        }
        docsEnLote.add(docKey);
      }

      if (!ROLES_EMPLEADO.includes(rol as RolEmpleado)) {
        errores.push('Rol inválido (debe ser coordinador o tecnico)');
      }

      let clasificacion: ClasificacionFila = 'con_error';
      let seleccionado_sugerido = false;

      if (errores.length === 0) {
        if (rol === 'coordinador') {
          if (cupoCoordRestante > 0) {
            clasificacion = 'valido_con_cupo';
            seleccionado_sugerido = true;
            cupoCoordRestante -= 1;
          } else {
            clasificacion = 'valido_sin_cupo';
          }
        } else {
          if (cupoTecRestante > 0) {
            clasificacion = 'valido_con_cupo';
            seleccionado_sugerido = true;
            cupoTecRestante -= 1;
          } else {
            clasificacion = 'valido_sin_cupo';
          }
        }
      }

      return {
        fila_origen: fila.fila_origen ?? idx + 2,
        nombres,
        apellidos,
        tipo_documento,
        documento,
        correo,
        telefono,
        rol,
        errores,
        clasificacion,
        seleccionado_sugerido,
      };
    });

    return {
      lote_id: crypto.randomUUID(),
      cupos: resumenCupos,
      resumen: {
        total_filas: filasValidadas.length,
        validos_con_cupo: filasValidadas.filter((f) => f.clasificacion === 'valido_con_cupo').length,
        validos_sin_cupo: filasValidadas.filter((f) => f.clasificacion === 'valido_sin_cupo').length,
        con_errores: filasValidadas.filter((f) => f.clasificacion === 'con_error').length,
      },
      filas: filasValidadas,
    };
  }

  /**
   * Etapa 2: Lee el .xlsx, valida estructura, limpia filas vacías y clasifica cada fila.
   */
  async procesarYValidarExcel(
    file: { originalname: string; size: number; buffer: Buffer } | undefined,
    empresaId: string
  ) {
    if (!file) throw new AppError('Debes adjuntar un archivo Excel (.xlsx)', 400);

    const nombre = file.originalname.toLowerCase();
    if (!nombre.endsWith('.xlsx')) {
      throw new AppError('Formato inválido: solo se permiten archivos .xlsx', 400);
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new AppError('El archivo supera el tamaño máximo permitido (5 MB)', 400);
    }

    const workbook = XLSX.read(file.buffer, { type: 'buffer' });
    const primeraHoja = workbook.SheetNames[0];
    if (!primeraHoja) throw new AppError('El archivo Excel no contiene hojas', 400);

    const sheet = workbook.Sheets[primeraHoja];
    const matriz = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matriz.length === 0) throw new AppError('El archivo Excel está vacío', 400);

    const headers = (matriz[0] as unknown[]).map((h) => String(h ?? '').trim());
    for (const colRequerida of COLUMNAS_PLANTILLA) {
      if (!headers.includes(colRequerida)) {
        throw new AppError(
          `Falta la columna obligatoria "${colRequerida}" en la plantilla Excel`,
          400
        );
      }
    }

    const idxMap = new Map<string, number>();
    headers.forEach((h, i) => idxMap.set(h, i));

    const filasLimpias: FilaImportacionInputDTO[] = [];
    for (let r = 1; r < matriz.length; r++) {
      const row = matriz[r] as unknown[];
      const esVacia = row.every((cell) => String(cell ?? '').trim() === '');
      if (esVacia) continue;

      filasLimpias.push({
        fila_origen: r + 1,
        nombres: String(row[idxMap.get('Nombres')!] ?? '').trim(),
        apellidos: String(row[idxMap.get('Apellidos')!] ?? '').trim(),
        tipo_documento: String(row[idxMap.get('Tipo documento')!] ?? '').trim(),
        documento: String(row[idxMap.get('Documento')!] ?? '').trim(),
        correo: String(row[idxMap.get('Correo')!] ?? '').trim(),
        telefono: String(row[idxMap.get('Teléfono')!] ?? '').trim(),
        rol: String(row[idxMap.get('Rol')!] ?? '').trim(),
      });
    }

    if (filasLimpias.length === 0) {
      throw new AppError('El archivo no contiene registros de empleados para importar', 400);
    }
    if (filasLimpias.length > MAX_FILAS_POR_CARGA) {
      throw new AppError(
        `El archivo supera el máximo permitido de ${MAX_FILAS_POR_CARGA} filas por carga`,
        400
      );
    }

    return this.validarFilas(filasLimpias, empresaId);
  }

  /**
   * Etapa 3: Revalidación en línea si el admin edita o cambia roles en la tabla previa.
   */
  async revalidarFilasEnLinea(filas: FilaImportacionInputDTO[], empresaId: string) {
    if (!Array.isArray(filas) || filas.length === 0) {
      throw new AppError('Debes enviar al menos una fila para validar', 400);
    }
    return this.validarFilas(filas, empresaId);
  }

  /**
   * Etapas 4 y 5: Persistencia diferenciada en una transacción:
   * - Seleccionados válidos dentro de cupo -> usuarios (Activo + PENDIENTE_CREACION + token 3 días)
   * - Válidos no seleccionados -> usuarios (Inactivo, sin token)
   * - Con errores -> borradores_importacion
   */
  async confirmarLote(
    empresaId: string,
    filasInput: FilaImportacionInputDTO[],
    loteIdInput?: string
  ) {
    if (!Array.isArray(filasInput) || filasInput.length === 0) {
      throw new AppError('No hay filas para confirmar en el lote', 400);
    }

    const validacion = await this.validarFilas(filasInput, empresaId);
    const loteId = loteIdInput && isUuid(loteIdInput) ? loteIdInput : validacion.lote_id;

    // Asociar la selección del usuario con las filas revalidadas
    const seleccionUsuario = filasInput.map((f) => Boolean(f.seleccionado));

    const seleccionadasValidas = validacion.filas.filter(
      (f, idx) => f.errores.length === 0 && seleccionUsuario[idx]
    );
    const noSeleccionadasValidas = validacion.filas.filter(
      (f, idx) => f.errores.length === 0 && !seleccionUsuario[idx]
    );
    const conErrores = validacion.filas.filter((f) => f.errores.length > 0);

    // Verificar que un registro con error no haya intentado marcarse como seleccionado
    const errorSeleccionado = validacion.filas.some(
      (f, idx) => f.errores.length > 0 && seleccionUsuario[idx]
    );
    if (errorSeleccionado) {
      throw new AppError(
        'No se puede seleccionar un registro con datos incorrectos. Corrígelo o desmárcalo para guardarlo como borrador.',
        400
      );
    }

    const reqCoord = seleccionadasValidas.filter((f) => f.rol === 'coordinador').length;
    const reqTec = seleccionadasValidas.filter((f) => f.rol === 'tecnico').length;

    const tokensGenerados: Array<{ correo: string; token_activacion: string }> = [];

    const resultado = await sequelize.transaction(async (t: Transaction) => {
      await cuposService.validarDisponibilidad(
        empresaId,
        { coordinador: reqCoord, tecnico: reqTec },
        t
      );

      const creadosActivos: unknown[] = [];
      for (const fila of seleccionadasValidas) {
        const { token, tokenHash, expiresAt } = activacionService.prepararTokenActivacion();
        const passwordTemporal = await hashPassword(crypto.randomBytes(32).toString('hex'));

        const usuario = await Usuario.create(
          {
            nombre: fila.nombres,
            apellido: fila.apellidos,
            tipo_documento: fila.tipo_documento,
            cedula: fila.documento,
            correo: fila.correo,
            telefono: fila.telefono,
            password_hash: passwordTemporal,
            rol: fila.rol,
            estado_habilitacion: 'Activo',
            estado_credenciales: 'PENDIENTE_CREACION',
            token_seguridad: tokenHash,
            token_expiracion: expiresAt,
            empresa_id: empresaId,
          },
          { transaction: t }
        );

        const { password_hash, token_seguridad, token_expiracion, ...seguro } = usuario.toJSON();
        creadosActivos.push(seguro);
        tokensGenerados.push({ correo: fila.correo, token_activacion: token });
      }

      const creadosInactivos: unknown[] = [];
      for (const fila of noSeleccionadasValidas) {
        const passwordTemporal = await hashPassword(crypto.randomBytes(32).toString('hex'));

        const usuario = await Usuario.create(
          {
            nombre: fila.nombres,
            apellido: fila.apellidos,
            tipo_documento: fila.tipo_documento,
            cedula: fila.documento,
            correo: fila.correo,
            telefono: fila.telefono,
            password_hash: passwordTemporal,
            rol: fila.rol,
            estado_habilitacion: 'Inactivo',
            estado_credenciales: 'PENDIENTE_CREACION',
            token_seguridad: null,
            token_expiracion: null,
            empresa_id: empresaId,
          },
          { transaction: t }
        );

        const { password_hash, token_seguridad, token_expiracion, ...seguro } = usuario.toJSON();
        creadosInactivos.push(seguro);
      }

      let borradoresGuardados: BorradorImportacion[] = [];
      if (conErrores.length > 0) {
        borradoresGuardados = await BorradorImportacion.bulkCreate(
          conErrores.map((fila) => ({
            empresa_id: empresaId,
            lote_id: loteId,
            fila_origen: fila.fila_origen,
            nombres: fila.nombres,
            apellidos: fila.apellidos,
            tipo_documento: fila.tipo_documento,
            documento: fila.documento,
            correo: fila.correo,
            telefono: fila.telefono,
            rol: fila.rol,
            errores: fila.errores,
          })),
          { transaction: t }
        );
      }

      return {
        lote_id: loteId,
        habilitados_pendientes: creadosActivos.length,
        guardados_inactivos: creadosInactivos.length,
        borradores_con_error: borradoresGuardados.length,
        usuarios_habilitados: creadosActivos,
        usuarios_inactivos: creadosInactivos,
        borradores: borradoresGuardados,
      };
    });

    // Envío de correos únicamente para los seleccionados dentro de cupo
    for (const item of tokensGenerados) {
      activacionService.notificarEnvioCorreo(item.correo, item.token_activacion);
    }

    return {
      ...resultado,
      tokens_activacion: tokensGenerados,
    };
  }

  async listarBorradores(empresaId: string) {
    return BorradorImportacion.findAll({
      where: { empresa_id: empresaId },
      order: [['createdAt', 'DESC']],
    });
  }

  async editarBorrador(id: string, data: UpdateBorradorDTO, empresaId: string) {
    if (!isUuid(id)) throw new AppError('Borrador no encontrado', 404);
    const borrador = await BorradorImportacion.findOne({ where: { id, empresa_id: empresaId } });
    if (!borrador) throw new AppError('Borrador no encontrado', 404);

    const actualizado = {
      nombres: (data.nombres ?? borrador.nombres).trim(),
      apellidos: (data.apellidos ?? borrador.apellidos).trim(),
      tipo_documento: (data.tipo_documento ?? borrador.tipo_documento).trim().toUpperCase(),
      documento: (data.documento ?? borrador.documento).trim(),
      correo: (data.correo ?? borrador.correo).trim().toLowerCase(),
      telefono: (data.telefono ?? borrador.telefono).trim(),
      rol: (data.rol ?? borrador.rol).trim().toLowerCase(),
    };

    const revalidacion = await this.validarFilas([actualizado], empresaId);
    const filaValidada = revalidacion.filas[0];

    await borrador.update({
      ...actualizado,
      errores: filaValidada.errores,
    });

    return {
      borrador,
      listo_para_promover: filaValidada.errores.length === 0,
      clasificacion: filaValidada.clasificacion,
    };
  }

  /**
   * Promueve un borrador válido a la tabla usuarios:
   * - Como Pendiente de activación (Activo) si hay cupo disponible.
   * - Como Inactivo si los cupos están llenos.
   */
  async promoverBorrador(id: string, empresaId: string) {
    if (!isUuid(id)) throw new AppError('Borrador no encontrado', 404);
    const borrador = await BorradorImportacion.findOne({ where: { id, empresa_id: empresaId } });
    if (!borrador) throw new AppError('Borrador no encontrado', 404);

    const revalidacion = await this.validarFilas(
      [
        {
          nombres: borrador.nombres,
          apellidos: borrador.apellidos,
          tipo_documento: borrador.tipo_documento,
          documento: borrador.documento,
          correo: borrador.correo,
          telefono: borrador.telefono,
          rol: borrador.rol,
        },
      ],
      empresaId
    );

    const fila = revalidacion.filas[0];
    if (fila.errores.length > 0) {
      await borrador.update({ errores: fila.errores });
      throw new AppError(`El borrador aún tiene errores: ${fila.errores.join(', ')}`, 400);
    }

    const tieneCupo = fila.clasificacion === 'valido_con_cupo';
    let tokenGenerado: string | null = null;

    const usuario = await sequelize.transaction(async (t) => {
      const passwordTemporal = await hashPassword(crypto.randomBytes(32).toString('hex'));

      let tokenHash: string | null = null;
      let expiresAt: Date | null = null;
      if (tieneCupo) {
        const tokenData = activacionService.prepararTokenActivacion();
        tokenGenerado = tokenData.token;
        tokenHash = tokenData.tokenHash;
        expiresAt = tokenData.expiresAt;
      }

      const creado = await Usuario.create(
        {
          nombre: fila.nombres,
          apellido: fila.apellidos,
          tipo_documento: fila.tipo_documento,
          cedula: fila.documento,
          correo: fila.correo,
          telefono: fila.telefono,
          password_hash: passwordTemporal,
          rol: fila.rol,
          estado_habilitacion: tieneCupo ? 'Activo' : 'Inactivo',
          estado_credenciales: 'PENDIENTE_CREACION',
          token_seguridad: tokenHash,
          token_expiracion: expiresAt,
          empresa_id: empresaId,
        },
        { transaction: t }
      );

      await borrador.destroy({ transaction: t });
      return creado;
    });

    if (tieneCupo && tokenGenerado) {
      activacionService.notificarEnvioCorreo(usuario.correo, tokenGenerado);
    }

    const { password_hash, token_seguridad, token_expiracion, ...usuarioSeguro } = usuario.toJSON();
    return {
      usuario: usuarioSeguro,
      estado_asignado: tieneCupo ? 'Pendiente de activación' : 'Inactivo (sin cupo disponible)',
      token_activacion: tokenGenerado,
    };
  }

  async eliminarBorrador(id: string, empresaId: string) {
    if (!isUuid(id)) throw new AppError('Borrador no encontrado', 404);
    const borrador = await BorradorImportacion.findOne({ where: { id, empresa_id: empresaId } });
    if (!borrador) throw new AppError('Borrador no encontrado', 404);
    await borrador.destroy();
    return { message: 'Borrador eliminado definitivamente' };
  }
}
