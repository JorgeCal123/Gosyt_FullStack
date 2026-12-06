import { Router } from 'express';
import { PagosController } from './pagos.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new PagosController();

router.post('/compra-publica/iniciar', controller.iniciarCompraPublica.bind(controller));
router.post('/compra-publica/:id/confirmar', controller.confirmarCompraPublica.bind(controller));

router.use(authMiddleware);

router.get('/', requirePermission(PERMISSIONS.SUSCRIPCIONES_READ), controller.listar.bind(controller));
router.post(
  '/iniciar',
  requirePermission(PERMISSIONS.SUSCRIPCIONES_READ),
  controller.iniciarSuscripcion.bind(controller)
);
router.post(
  '/:id/confirmar',
  requirePermission(PERMISSIONS.SUSCRIPCIONES_READ),
  controller.confirmar.bind(controller)
);

export default router;
