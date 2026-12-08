import { Router } from 'express';
import { InsumosController } from './insumos.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new InsumosController();

router.use(authMiddleware);

router.get(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.INSUMOS_READ),
  controller.listarPorTarea.bind(controller)
);
router.post(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.INSUMOS_CREATE),
  controller.crear.bind(controller)
);
router.put(
  '/:id',
  requirePermission(PERMISSIONS.INSUMOS_UPDATE),
  controller.editarPorLider.bind(controller)
);
router.patch(
  '/:id/revisar',
  requirePermission(PERMISSIONS.INSUMOS_REVIEW),
  controller.revisarPorCoordinador.bind(controller)
);
router.patch(
  '/:id/estado',
  requirePermission(PERMISSIONS.INSUMOS_DISPATCH),
  controller.cambiarEstadoDespacho.bind(controller)
);

export default router;
