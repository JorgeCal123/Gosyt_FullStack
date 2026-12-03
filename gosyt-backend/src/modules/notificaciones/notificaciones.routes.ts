import { Router } from 'express';
import { NotificacionesController } from './notificaciones.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new NotificacionesController();

router.use(authMiddleware);

router.get('/', requirePermission(PERMISSIONS.NOTIFICACIONES_READ), controller.listar.bind(controller));
router.patch('/leer-todas', requirePermission(PERMISSIONS.NOTIFICACIONES_UPDATE), controller.marcarTodasLeidas.bind(controller));
router.patch('/:id/leer', requirePermission(PERMISSIONS.NOTIFICACIONES_UPDATE), controller.marcarLeida.bind(controller));

export default router;
