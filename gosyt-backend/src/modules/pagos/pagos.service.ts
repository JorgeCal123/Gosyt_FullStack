import crypto from 'crypto';
import { sequelize } from '../../config/database';
import { AppError } from '../../core/errors/AppError';
import { isUuid } from '../../core/utils/validators';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { PlanesService } from '../planes/planes.service';
import { Plan } from '../planes/planes.model';
import { AuthUserContext } from '../tareas/tareas.service';
import { EstadoPago, Pago } from './pagos.model';

const planesService = new PlanesService();
const notificacionesService = new NotificacionesService();

export class PagosService {
  /**
   * Crea la preferencia de pago en Mercado Pago (o en modo Sandbox Developer si no hay Access Token).
   */
  private async crearPreferenciaMercadoPago(pago: Pago, plan: Plan, correo: string) {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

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
              success: `${frontendUrl}/dashboard?pago=aprobado&ref=${pago.referencia_externa}`,
              failure: `${frontendUrl}/dashboard?pago=rechazado&ref=${pago.referencia_externa}`,
              pending: `${frontendUrl}/dashboard?pago=pendiente&ref=${pago.referencia_externa}`,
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

    if (empresaIdCheck && pago.empresa_id !== empresaIdCheck) {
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
        usuario_ids: [pago.usuario_id],
        empresa_id: pago.empresa_id,
        tipo: 'INSUMO_ACTUALIZADO',
        titulo: 'Pago rechazado',
        mensaje: `El pago ${pago.referencia_externa} por el plan "${plan.nombre}" fue rechazado. Tu plan actual no sufrió cambios.`,
      });

      return { pago, empresa: null };
    }

    const idsMantener = usuariosAMantenerIds ?? pago.usuarios_mantener_ids ?? undefined;

    const empresaActualizada = await sequelize.transaction(async (t) => {
      const empresa = await planesService.aplicarPlanAEmpresa(
        pago.empresa_id,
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
          usuario_ids: [pago.usuario_id],
          empresa_id: pago.empresa_id,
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
