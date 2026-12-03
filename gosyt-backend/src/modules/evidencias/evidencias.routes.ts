import { Router } from 'express';
import { EvidenciasController } from './evidencias.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new EvidenciasController();

router.use(authMiddleware);

router.get(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.EVIDENCIAS_READ),
  controller.listarPorTarea.bind(controller)
);
router.post(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.EVIDENCIAS_CREATE),
  controller.crear.bind(controller)
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.EVIDENCIAS_DELETE),
  controller.eliminar.bind(controller)
);

export default router;
