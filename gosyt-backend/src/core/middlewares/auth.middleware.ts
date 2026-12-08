import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { Usuario } from '../../modules/usuarios/usuarios.model';
import { Empresa } from '../../modules/empresas/empresa.model';
import { AppError } from '../errors/AppError';

// Extendemos el tipo Request para incluir el usuario autenticado
declare global { namespace Express { interface Request { user?: JwtPayload; } } }

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            throw new AppError('Token no proporcionado', 401);
        }

        const token = authHeader.split(' ')[1];
        const payload = verifyToken(token);

        // Regla REQ_AUT_08: si la cuenta fue inactivada después de emitir el token, rechaza
        const usuario = await Usuario.findByPk(payload.id);
        if (!usuario) throw new AppError('Usuario no encontrado', 401);
        if (usuario.estado_habilitacion !== 'Activo') {
            throw new AppError('Cuenta inactiva', 401);
        }

        req.user = payload;

        if (payload.rol !== 'owner_gosyt' && payload.empresa_id && req.method !== 'GET') {
            const url = req.originalUrl || '';
            const rutaPermitida =
                url.startsWith('/api/pagos') ||
                url.startsWith('/api/v1/pagos') ||
                url.startsWith('/api/auth') ||
                url.startsWith('/api/v1/auth');

            if (!rutaPermitida) {
                const empresa = await Empresa.findByPk(payload.empresa_id, {
                    attributes: ['estado', 'trialExpiresAt'],
                });
                const vencido =
                    empresa &&
                    (empresa.estado !== 'Activa' ||
                        (empresa.trialExpiresAt && new Date(empresa.trialExpiresAt) < new Date()));

                if (vencido) {
                    return next(
                        new AppError(
                            'El plan de tu empresa ha vencido. Solo tienes acceso de visualización hasta que renueves tu suscripción.',
                            403
                        )
                    );
                }
            }
        }

        next();
    } catch (error) {
        if (error instanceof AppError) {
            return next(error);
        }
        next(new AppError('No autorizado', 401));
    }
}