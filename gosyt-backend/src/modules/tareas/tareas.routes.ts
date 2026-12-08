import { Router } from 'express';
import { TareasController } from './tareas.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new TareasController();

router.use(authMiddleware);

router.get('/', requirePermission(PERMISSIONS.TAREAS_READ), controller.listar.bind(controller));
router.get('/:id', requirePermission(PERMISSIONS.TAREAS_READ), controller.obtenerPorId.bind(controller));
router.post('/', requirePermission(PERMISSIONS.TAREAS_CREATE), controller.crear.bind(controller));
router.put('/:id', requirePermission(PERMISSIONS.TAREAS_UPDATE), controller.actualizar.bind(controller));
router.delete('/:id', requirePermission(PERMISSIONS.TAREAS_DELETE), controller.eliminar.bind(controller));

router.put(
  '/:id/asignaciones',
  requirePermission(PERMISSIONS.TAREAS_ASSIGN),
  controller.asignarTecnicos.bind(controller)
);

router.patch('/:id/pausar', requirePermission(PERMISSIONS.TAREAS_PAUSAR), controller.pausar.bind(controller));
router.patch('/:id/reanudar', requirePermission(PERMISSIONS.TAREAS_REANUDAR), controller.reanudar.bind(controller));
router.patch(
  '/:id/completar',
  requirePermission(PERMISSIONS.TAREAS_COMPLETAR),
  controller.completar.bind(controller)
);
router.patch(
  '/:id/devolver',
  requirePermission(PERMISSIONS.TAREAS_FINALIZAR),
  controller.devolver.bind(controller)
);
router.patch(
  '/:id/finalizar',
  requirePermission(PERMISSIONS.TAREAS_FINALIZAR),
  controller.finalizar.bind(controller)
);

export default router;
