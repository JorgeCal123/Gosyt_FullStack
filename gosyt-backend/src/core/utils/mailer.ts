import nodemailer from 'nodemailer';
import { env } from '../../config/env';

export interface ActivationEmailPayload {
    to: string;
    nombre: string;
    nombreEmpresa?: string;
    rol?: string;
    expiresAt?: Date | string;
    token: string;
    tipo?: 'prueba' | 'compra' | 'usuario';
    nombrePlan?: string;
}

export interface PasswordResetEmailPayload {
    to: string;
    token: string;
}

export interface EmailSendResult {
    sent: boolean;
    reason?: string;
}

function createTransporter() {
    if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
        return null;
    }

    return nodemailer.createTransport({
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.secure,
        auth: {
            user: env.smtp.user,
            pass: env.smtp.pass,
        },
    });
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export async function sendActivationEmail(payload: ActivationEmailPayload): Promise<EmailSendResult> {
    const activationUrl = `${env.frontendUrl.replace(/\/$/, '')}/activar-cuenta?token=${encodeURIComponent(payload.token)}`;
    const safeName = escapeHtml(payload.nombre || 'Usuario');
    const safeEmpresa = payload.nombreEmpresa ? escapeHtml(payload.nombreEmpresa) : '';
    const safePlan = payload.nombrePlan ? escapeHtml(payload.nombrePlan) : '';
    const safeRol = payload.rol ? escapeHtml(payload.rol) : '';
    const fechaVencimiento = new Date(
        payload.expiresAt ?? Date.now() + 72 * 60 * 60 * 1000
    ).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });

    let subject = 'Activa tu cuenta en GoSYT';
    let plainIntro = 'Tu cuenta en GoSYT ha sido habilitada. Usa el siguiente token para crear tu contraseña.';
    let htmlIntro = plainIntro;

    if (payload.tipo === 'usuario') {
        const empresaRaw = payload.nombreEmpresa ? `"${payload.nombreEmpresa}"` : 'tu empresa';
        const empresaHtml = safeEmpresa ? `<strong>${safeEmpresa}</strong>` : 'tu empresa';
        const rolRaw = payload.rol || 'usuario';
        const rolHtml = safeRol ? `<strong>${safeRol}</strong>` : '<strong>usuario</strong>';
        plainIntro = `La empresa ${empresaRaw} creó tu cuenta como: ${rolRaw}.\n\nPara activar tu cuenta, selecciona el botón "Activar cuenta y crear contraseña" y define tu nueva contraseña.\nEste enlace tiene una vigencia de 3 días (vence el ${fechaVencimiento}).\nSi no puedes activar tu contraseña o el enlace vence, comunícate con el administrador de tu empresa para que te envíe un nuevo token de activación.`;
        htmlIntro = `La empresa ${empresaHtml} creó tu cuenta como: ${rolHtml}.<br/><br/>Para activar tu cuenta, haz clic en el botón <strong>"Activar cuenta y crear contraseña"</strong> y define tu nueva contraseña.<br/>Este enlace tiene una vigencia de <strong>3 días</strong> (vence el <strong>${escapeHtml(fechaVencimiento)}</strong>).<br/>Si no puedes activar tu contraseña o el enlace vence, comunícate con el administrador de tu empresa para que te vuelva a enviar el token de activación.`;
    } else if (payload.tipo === 'prueba') {
        subject = 'Tu prueba gratuita en GoSYT fue aprobada - Token de activación';
        const empresaRaw = payload.nombreEmpresa ? ` para ${payload.nombreEmpresa}` : '';
        const empresaHtml = safeEmpresa ? ` para ${safeEmpresa}` : '';
        plainIntro = `Tu solicitud de prueba gratuita${empresaRaw} fue aprobada. Ingresa el siguiente token de activación para definir tu contraseña e iniciar sesión.`;
        htmlIntro = `Tu solicitud de prueba gratuita${empresaHtml} fue aprobada. Ingresa el siguiente token de activación para definir tu contraseña e iniciar sesión.`;
    } else if (payload.tipo === 'compra') {
        subject = 'Compra confirmada en GoSYT - Activa tu cuenta';
        const planRaw = payload.nombrePlan ? ` el plan ${payload.nombrePlan}` : ' tu plan';
        const planHtml = safePlan ? ` el plan ${safePlan}` : ' tu plan';
        const empresaRaw = payload.nombreEmpresa ? ` para ${payload.nombreEmpresa}` : '';
        const empresaHtml = safeEmpresa ? ` para ${safeEmpresa}` : '';
        plainIntro = `Gracias por adquirir${planRaw} en GoSYT${empresaRaw}. Usa el siguiente token de activación para crear tu contraseña.`;
        htmlIntro = `Gracias por adquirir${planHtml} en GoSYT${empresaHtml}. Usa el siguiente token de activación para crear tu contraseña.`;
    }

    const transporter = createTransporter();
    if (!transporter) {
        console.warn(
            `[SMTP no configurado] Token de activación para ${payload.to}: ${payload.token} | Link: ${activationUrl}`
        );
        return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
    }

    try {
        await transporter.sendMail({
            from: env.smtp.from,
            to: payload.to,
            subject,
            text: `Hola ${payload.nombre || 'Usuario'},\n\n${plainIntro}\n\nToken de activación (vigencia 3 días): ${payload.token}\nEnlace directo: ${activationUrl}\n\nSi no solicitaste este acceso, puedes ignorar este mensaje.`,
            html: `
                <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;">
                    <h2 style="margin-top: 0; color: #0f172a;">Bienvenido a GoSYT</h2>
                    <p>Hola <strong>${safeName}</strong>,</p>
                    <p>${htmlIntro}</p>
                    <div style="background: #f1f5f9; padding: 14px 16px; border-radius: 8px; margin: 18px 0;">
                        <div style="font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em;">Token de activación (válido por 3 días)</div>
                        <div style="font-family: monospace; font-size: 15px; font-weight: bold; color: #0f172a; word-break: break-all; margin-top: 6px;">${escapeHtml(payload.token)}</div>
                    </div>
                    <p style="margin: 20px 0;">
                        <a href="${activationUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 11px 18px; border-radius: 8px; font-weight: 600;">
                            Activar cuenta y crear contraseña
                        </a>
                    </p>
                    <p style="font-size: 13px; color: #64748b;">O copia este enlace en tu navegador:<br/><a href="${activationUrl}">${activationUrl}</a></p>
                </div>
            `,
        });
        return { sent: true };
    } catch (error) {
        console.error(`[Mailer] Error enviando token de activación a ${payload.to}:`, error);
        return { sent: false, reason: 'SMTP_SEND_ERROR' };
    }
}

export async function sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<EmailSendResult> {
    const resetUrl = `${env.frontendUrl.replace(/\/$/, '')}/recuperar-password?token=${encodeURIComponent(payload.token)}`;
    const transporter = createTransporter();

    if (!transporter) {
        console.warn(
            `[SMTP no configurado] Token de recuperación para ${payload.to}: ${payload.token} | Link: ${resetUrl}`
        );
        return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
    }

    try {
        await transporter.sendMail({
            from: env.smtp.from,
            to: payload.to,
            subject: 'Recuperación de contraseña - GoSYT',
            text: `Recibimos una solicitud para restablecer tu contraseña en GoSYT.\n\nToken de recuperación (vigencia 3 días): ${payload.token}\nEnlace directo: ${resetUrl}\n\nSi no fuiste tú, ignora este correo.`,
            html: `
                <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;">
                    <h2 style="margin-top: 0; color: #0f172a;">Recuperar contraseña</h2>
                    <p>Recibimos una solicitud para restablecer tu contraseña en GoSYT.</p>
                    <div style="background: #f1f5f9; padding: 14px 16px; border-radius: 8px; margin: 18px 0;">
                        <div style="font-size: 12px; color: #64748b; text-transform: uppercase;">Token de recuperación</div>
                        <div style="font-family: monospace; font-size: 15px; font-weight: bold; color: #0f172a; word-break: break-all; margin-top: 6px;">${escapeHtml(payload.token)}</div>
                    </div>
                    <p style="margin: 20px 0;">
                        <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 11px 18px; border-radius: 8px; font-weight: 600;">
                            Restablecer contraseña
                        </a>
                    </p>
                </div>
            `,
        });
        return { sent: true };
    } catch (error) {
        console.error(`[Mailer] Error enviando recuperación a ${payload.to}:`, error);
        return { sent: false, reason: 'SMTP_SEND_ERROR' };
    }
}
