import { Router } from 'express';
import { ComentariosController } from './comentarios.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new ComentariosController();

router.use(authMiddleware);

router.get(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.COMENTARIOS_READ),
  controller.listar.bind(controller)
);
router.post(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.COMENTARIOS_CREATE),
  controller.crear.bind(controller)
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.COMENTARIOS_DELETE),
  controller.eliminar.bind(controller)
);

export default router;
