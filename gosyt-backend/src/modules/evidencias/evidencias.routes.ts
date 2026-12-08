import { Router } from 'express';
import multer from 'multer';
import { EvidenciasController } from './evidencias.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new EvidenciasController();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 20 },
});

router.use(authMiddleware);

router.get(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.EVIDENCIAS_READ),
  controller.listarPorTarea.bind(controller)
);
router.post(
  '/tarea/:tareaId',
  requirePermission(PERMISSIONS.EVIDENCIAS_CREATE),
  upload.array('archivos', 20),
  controller.crear.bind(controller)
);
router.put(
  '/:id',
  requirePermission(PERMISSIONS.EVIDENCIAS_UPDATE),
  upload.array('archivos', 20),
  controller.actualizar.bind(controller)
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.EVIDENCIAS_DELETE),
  controller.eliminar.bind(controller)
);

export default router;
