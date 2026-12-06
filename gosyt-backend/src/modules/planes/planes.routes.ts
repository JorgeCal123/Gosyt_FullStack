import { Router } from 'express';
import { PlanesController } from './planes.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new PlanesController();

router.get('/publicos', controller.listarPublicos.bind(controller));

router.use(authMiddleware);

router.get('/', requirePermission(PERMISSIONS.SUSCRIPCIONES_READ), controller.listar.bind(controller));
router.get(
  '/:id/impacto-downgrade',
  requirePermission(PERMISSIONS.SUSCRIPCIONES_READ),
  controller.verificarDowngrade.bind(controller)
);
router.post('/', requirePermission(PERMISSIONS.PLANES_MANAGE), controller.crear.bind(controller));
router.put('/:id', requirePermission(PERMISSIONS.PLANES_MANAGE), controller.actualizar.bind(controller));

export default router;
