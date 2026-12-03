import { Router } from 'express';
import multer from 'multer';
import { UsuarioController } from './usuarios.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { requirePermission } from '../../core/middlewares/permission.middleware';
import { PERMISSIONS } from '../../core/permissions/permissions';

const router = Router();
const controller = new UsuarioController();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(authMiddleware);

// Cupos del plan activo de la empresa (solo admin_empresa)
router.get('/cupos', requirePermission(PERMISSIONS.EMPLOYEES_IMPORT), controller.obtenerCupos.bind(controller));

// Registro masivo mediante Excel y gestión de borradores (solo admin_empresa)
router.get(
  '/importacion/plantilla',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.descargarPlantilla.bind(controller)
);
router.post(
  '/importacion/validar-excel',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  upload.single('archivo'),
  controller.validarExcel.bind(controller)
);
router.post(
  '/importacion/revalidar',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.revalidarFilas.bind(controller)
);
router.post(
  '/importacion/confirmar-lote',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.confirmarLote.bind(controller)
);

router.get(
  '/borradores',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.listarBorradores.bind(controller)
);
router.put(
  '/borradores/:borradorId',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.editarBorrador.bind(controller)
);
router.post(
  '/borradores/:borradorId/promover',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.promoverBorrador.bind(controller)
);
router.delete(
  '/borradores/:borradorId',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.eliminarBorrador.bind(controller)
);

// Habilitación masiva tras upgrade de plan (solo admin_empresa)
router.post(
  '/habilitar-masivo',
  requirePermission(PERMISSIONS.EMPLOYEES_UPDATE),
  controller.habilitarMasivo.bind(controller)
);

// Listado y consulta (admin_empresa y coordinador de la misma empresa)
router.get('/', requirePermission(PERMISSIONS.EMPLOYEES_READ), controller.getAll.bind(controller));
router.get('/:id', requirePermission(PERMISSIONS.EMPLOYEES_READ), controller.getById.bind(controller));

// Gestión individual (exclusivo admin_empresa)
router.post('/', requirePermission(PERMISSIONS.EMPLOYEES_CREATE), controller.create.bind(controller));
router.put('/:id', requirePermission(PERMISSIONS.EMPLOYEES_UPDATE), controller.update.bind(controller));
router.patch(
  '/:id/rol',
  requirePermission(PERMISSIONS.EMPLOYEES_ROLE_UPDATE),
  controller.updateRole.bind(controller)
);
router.patch(
  '/:id/estado',
  requirePermission(PERMISSIONS.EMPLOYEES_UPDATE),
  controller.cambiarEstado.bind(controller)
);
router.post(
  '/:id/reenviar-activacion',
  requirePermission(PERMISSIONS.EMPLOYEES_IMPORT),
  controller.reenviarActivacion.bind(controller)
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.EMPLOYEES_DELETE),
  controller.delete.bind(controller)
);

export default router;
