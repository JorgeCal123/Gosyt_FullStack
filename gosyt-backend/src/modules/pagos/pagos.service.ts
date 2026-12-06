import crypto from 'crypto';
import { sequelize } from '../../config/database';
import { env } from '../../config/env';
import { AppError } from '../../core/errors/AppError';
import { hashPassword } from '../../core/utils/hash';
import { sendActivationEmail } from '../../core/utils/mailer';
import { generateActivationToken } from '../../core/utils/token';
import { isEmail, isUuid } from '../../core/utils/validators';
import { Empresa, PlanEmpresa } from '../empresas/empresa.model';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { PlanesService } from '../planes/planes.service';
import { Plan } from '../planes/planes.model';
import { AuthUserContext } from '../tareas/tareas.service';
import { Usuario } from '../usuarios/usuarios.model';
import { DatosCompraPublica, EstadoPago, Pago } from './pagos.model';

const planesService = new PlanesService();
const notificacionesService = new NotificacionesService();

export class PagosService {
  /**
   * Crea la preferencia de pago en Mercado Pago (o en modo Sandbox Developer si no hay Access Token).
   */
  private async crearPreferenciaMercadoPago(
    pago: Pago,
    plan: Plan,
    correo: string,
    backRoute = '/dashboard'
  ) {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const frontendUrl = env.frontendUrl.replace(/\/$/, '');

    if (accessToken) {
      try {
        const resp = await fetch('https://api.mercadopago.com/checkout/preferences', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            items: [
              {
                title: `Suscripción GoSYT - Plan ${plan.nombre}`,
                quantity: 1,
                currency_id: 'COP',
                unit_price: plan.precio_cop,
              },
            ],
            payer: { email: correo },
            external_reference: pago.referencia_externa,
            back_urls: {
              success: `${frontendUrl}${backRoute}?pago=aprobado&ref=${pago.referencia_externa}`,
              failure: `${frontendUrl}${backRoute}?pago=rechazado&ref=${pago.referencia_externa}`,
              pending: `${frontendUrl}${backRoute}?pago=pendiente&ref=${pago.referencia_externa}`,
            },
            auto_return: 'approved',
          }),
        });

        if (resp.ok) {
          const data = (await resp.json()) as {
            id?: string;
            sandbox_init_point?: string;
            init_point?: string;
          };
          return {
            preferencia_mp_id: data.id ?? null,
            init_point: data.sandbox_init_point ?? data.init_point ?? null,
            sandbox_real: true,
          };
        }
      } catch {
        // Fallback automático al sandbox local si la red externa no está disponible
      }
    }

    const prefId = `MP-DEV-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      preferencia_mp_id: prefId,
      init_point: `https://sandbox.mercadopago.com.co/checkout/v1/redirect?pref_id=${prefId}`,
      sandbox_real: false,
    };
  }

  /**
   * Inicia la suscripción y crea un pago pendiente (o activa de inmediato si el plan es gratuito $0).
   */
  async iniciarSuscripcion(
    planId: string,
    usuariosAMantenerIds: string[] | undefined,
    user: AuthUserContext & { correo?: string }
  ) {
    if (!user.empresa_id) throw new AppError('Usuario sin empresa asociada', 403);
    if (user.rol !== 'admin_empresa') {
      throw new AppError('Solo el admin_empresa puede suscribirse y realizar pagos', 403);
    }

    const impacto = await planesService.verificarImpactoCambioPlan(user.empresa_id, planId);
    const { plan } = impacto;

    if (impacto.requiere_seleccion_downgrade) {
      if (!Array.isArray(usuariosAMantenerIds)) {
        return {
          requiere_seleccion_downgrade: true,
          impacto,
        };
      }
    }

    const referencia = `GOSYT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const pago = await Pago.create({
      empresa_id: user.empresa_id,
      plan_id: plan.id,
      usuario_id: user.id,
      valor_cop: plan.precio_cop,
      estado: 'Pendiente',
      referencia_externa: referencia,
      medio_pago: 'Mercado Pago',
      usuarios_mantener_ids: usuariosAMantenerIds ?? null,
    });

    // Plan gratuito ($0) se activa automáticamente sin pasar por pasarela
    if (plan.precio_cop === 0) {
      const confirmado = await this.confirmarPago(
        pago.id,
        'Aprobado',
        usuariosAMantenerIds,
        user.empresa_id
      );
      return {
        requiere_seleccion_downgrade: false,
        activado_inmediatamente: true,
        ...confirmado,
      };
    }

    const mp = await this.crearPreferenciaMercadoPago(
      pago,
      plan,
      user.correo || 'pagos@empresa.com'
    );

    await pago.update({
      preferencia_mp_id: mp.preferencia_mp_id,
      init_point: mp.init_point,
    });

    return {
      requiere_seleccion_downgrade: false,
      activado_inmediatamente: false,
      sandbox_real: mp.sandbox_real,
      pago,
      plan,
    };
  }

  /**
   * Confirma el pago (por sandbox frontend o webhook de Mercado Pago):
   * - Aprobado: activa/actualiza el plan de la empresa y aplica downgrade si aplica.
   * - Rechazado: deja intacta la empresa y notifica al admin_empresa.
   */
  async confirmarPago(
    pagoId: string,
    resultado: Extract<EstadoPago, 'Aprobado' | 'Rechazado'>,
    usuariosAMantenerIds?: string[],
    empresaIdCheck?: string
  ) {
    if (!isUuid(pagoId)) throw new AppError('Pago no encontrado', 404);
    const pago = await Pago.findByPk(pagoId);
    if (!pago) throw new AppError('Pago no encontrado', 404);
    if (!pago.empresa_id || !pago.usuario_id) {
      throw new AppError(
        'Este pago corresponde a una compra pública y debe confirmarse desde /pagos/compra-publica/:id/confirmar',
        400
      );
    }

    const empresaId = pago.empresa_id;
    const usuarioId = pago.usuario_id;

    if (empresaIdCheck && empresaId !== empresaIdCheck) {
      throw new AppError('No tienes permiso para confirmar este pago', 403);
    }
    if (pago.estado !== 'Pendiente') {
      throw new AppError(`El pago ya fue procesado con estado ${pago.estado}`, 409);
    }

    const plan = await Plan.findByPk(pago.plan_id);
    if (!plan) throw new AppError('Plan asociado no encontrado', 404);

    if (resultado === 'Rechazado') {
      await pago.update({
        estado: 'Rechazado',
        fecha_confirmacion: new Date(),
      });

      await notificacionesService.crearMultiples({
        usuario_ids: [usuarioId],
        empresa_id: empresaId,
        tipo: 'INSUMO_ACTUALIZADO',
        titulo: 'Pago rechazado',
        mensaje: `El pago ${pago.referencia_externa} por el plan "${plan.nombre}" fue rechazado. Tu plan actual no sufrió cambios.`,
      });

      return { pago, empresa: null };
    }

    const idsMantener = usuariosAMantenerIds ?? pago.usuarios_mantener_ids ?? undefined;

    const empresaActualizada = await sequelize.transaction(async (t) => {
      const empresa = await planesService.aplicarPlanAEmpresa(
        empresaId,
        plan,
        idsMantener,
        t
      );

      await pago.update(
        {
          estado: 'Aprobado',
          fecha_confirmacion: new Date(),
        },
        { transaction: t }
      );

      await notificacionesService.crearMultiples(
        {
          usuario_ids: [usuarioId],
          empresa_id: empresaId,
          tipo: 'TAREA_FINALIZADA',
          titulo: 'Plan activado exitosamente',
          mensaje: `Tu pago ${pago.referencia_externa} fue aprobado y el plan "${plan.nombre}" ya está activo.`,
        },
        t
      );

      return empresa;
    });

    return { pago, empresa: empresaActualizada };
  }

  /**
   * Inicia una compra directa de plan desde la vista pública (sin aprobación previa de owner_gosyt).
   */
  async iniciarCompraPublica(data: Partial<DatosCompraPublica> & { plan_id?: string }) {
    const { plan_id, nombre_empresa, nombre, apellido, correo, telefono } = data;
    if (
      !plan_id ||
      !nombre_empresa?.trim() ||
      !nombre?.trim() ||
      !apellido?.trim() ||
      !correo?.trim() ||
      !telefono?.trim()
    ) {
      throw new AppError(
        'Todos los campos son obligatorios: plan, empresa, nombre, apellido, correo y teléfono',
        400
      );
    }

    const correoNorm = correo.trim().toLowerCase();
    if (!isEmail(correoNorm)) throw new AppError('El formato del correo no es válido', 400);
    if (!isUuid(plan_id)) throw new AppError('Plan seleccionado no encontrado', 404);

    const plan = await Plan.findByPk(plan_id);
    if (!plan || plan.estado !== 'Activo') {
      throw new AppError('El plan seleccionado no está disponible', 404);
    }
    if (plan.precio_cop <= 0) {
      throw new AppError(
        'Para el plan de prueba gratuita utiliza la opción "Solicitar prueba gratuita"',
        400
      );
    }

    const [usuarioExistente, empresaExistente] = await Promise.all([
      Usuario.findOne({ where: { correo: correoNorm } }),
      Empresa.findOne({ where: { correo_contacto: correoNorm } }),
    ]);
    if (usuarioExistente || empresaExistente) {
      throw new AppError('Ya existe una empresa o usuario registrado con ese correo', 409);
    }

    const referencia = `GOSYT-COMPRA-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const datosRegistro: DatosCompraPublica = {
      nombre_empresa: nombre_empresa.trim(),
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      correo: correoNorm,
      telefono: telefono.trim(),
    };

    const pago = await Pago.create({
      empresa_id: null,
      usuario_id: null,
      plan_id: plan.id,
      valor_cop: plan.precio_cop,
      estado: 'Pendiente',
      referencia_externa: referencia,
      medio_pago: 'Mercado Pago',
      datos_registro: datosRegistro,
    });

    const mp = await this.crearPreferenciaMercadoPago(pago, plan, correoNorm, '/comprar-plan');
    await pago.update({
      preferencia_mp_id: mp.preferencia_mp_id,
      init_point: mp.init_point,
    });

    return {
      sandbox_real: mp.sandbox_real,
      pago,
      plan,
    };
  }

  /**
   * Confirma una compra pública: crea Empresa + Admin Empresa, envía el token de activación al correo
   * y notifica a owner_gosyt de la nueva compra.
   */
  async confirmarCompraPublica(
    pagoId: string,
    resultado: Extract<EstadoPago, 'Aprobado' | 'Rechazado'>
  ) {
    if (!isUuid(pagoId)) throw new AppError('Pago no encontrado', 404);
    const pago = await Pago.findByPk(pagoId);
    if (!pago) throw new AppError('Pago no encontrado', 404);
    if (pago.empresa_id || !pago.datos_registro) {
      throw new AppError('Este pago no corresponde a una compra pública pendiente', 400);
    }
    if (pago.estado !== 'Pendiente') {
      throw new AppError(`El pago ya fue procesado con estado ${pago.estado}`, 409);
    }

    const plan = await Plan.findByPk(pago.plan_id);
    if (!plan) throw new AppError('Plan asociado no encontrado', 404);

    if (resultado === 'Rechazado') {
      await pago.update({
        estado: 'Rechazado',
        fecha_confirmacion: new Date(),
      });
      return { pago, empresa: null };
    }

    const datos = pago.datos_registro;
    const [usuarioExistente, empresaExistente] = await Promise.all([
      Usuario.findOne({ where: { correo: datos.correo } }),
      Empresa.findOne({ where: { correo_contacto: datos.correo } }),
    ]);
    if (usuarioExistente || empresaExistente) {
      throw new AppError('Ya existe una empresa o usuario registrado con ese correo', 409);
    }

    const { token, tokenHash, expiresAt } = generateActivationToken();
    const passwordTemporal = await hashPassword(crypto.randomBytes(32).toString('hex'));
    const fechaVencimiento = new Date();
    fechaVencimiento.setMonth(fechaVencimiento.getMonth() + plan.duracion_meses);

    const owners = await Usuario.findAll({
      where: { rol: 'owner_gosyt', estado_habilitacion: 'Activo' },
      attributes: ['id'],
    });

    const { empresa, admin } = await sequelize.transaction(async (t) => {
      const empresaCreada = await Empresa.create(
        {
          nombre: datos.nombre_empresa,
          correo_contacto: datos.correo,
          telefono: datos.telefono,
          estado: 'Activa',
          isActive: true,
          plan: plan.nombre as PlanEmpresa,
          trialExpiresAt: fechaVencimiento,
        },
        { transaction: t }
      );

      const adminCreado = await Usuario.create(
        {
          nombre: datos.nombre,
          apellido: datos.apellido,
          correo: datos.correo,
          telefono: datos.telefono,
          password_hash: passwordTemporal,
          rol: 'admin_empresa',
          estado_habilitacion: 'Activo',
          estado_credenciales: 'PENDIENTE_CREACION',
          token_seguridad: tokenHash,
          token_expiracion: expiresAt,
          empresa_id: empresaCreada.id,
        },
        { transaction: t }
      );

      await pago.update(
        {
          empresa_id: empresaCreada.id,
          usuario_id: adminCreado.id,
          estado: 'Aprobado',
          fecha_confirmacion: new Date(),
          datos_registro: null,
        },
        { transaction: t }
      );

      if (owners.length > 0) {
        await notificacionesService.crearMultiples(
          {
            usuario_ids: owners.map((o) => o.id),
            empresa_id: empresaCreada.id,
            tipo: 'NUEVA_COMPRA_PLAN',
            titulo: 'Nueva compra directa de plan',
            mensaje: `La empresa "${empresaCreada.nombre}" compró el plan "${plan.nombre}" ($${plan.precio_cop.toLocaleString('es-CO')} COP). Contacto: ${datos.nombre} ${datos.apellido} (${datos.correo}, Tel: ${datos.telefono}).`,
          },
          t
        );
      }

      return { empresa: empresaCreada, admin: adminCreado };
    });

    const emailResult = await sendActivationEmail({
      to: datos.correo,
      nombre: `${datos.nombre} ${datos.apellido}`.trim(),
      nombreEmpresa: empresa.nombre,
      nombrePlan: plan.nombre,
      token,
      tipo: 'compra',
    });

    const { password_hash, token_seguridad, token_expiracion, ...adminSeguro } = admin.toJSON();
    return {
      pago,
      empresa,
      admin: adminSeguro,
      correo_enviado: emailResult.sent,
      ...(env.nodeEnv === 'development' && { token_activacion: token }),
    };
  }

  async listar(user: AuthUserContext) {
    const where = user.rol === 'owner_gosyt' ? {} : { empresa_id: user.empresa_id! };
    return Pago.findAll({
      where,
      include: [
        { association: 'plan', attributes: ['id', 'nombre', 'precio_cop', 'duracion_meses'] },
        { association: 'empresa', attributes: ['id', 'nombre', 'correo_contacto', 'plan'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }
}
