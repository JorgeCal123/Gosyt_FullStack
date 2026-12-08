import { Router } from 'express';
import { ReportesController } from './reportes.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';

const router = Router();
const controller = new ReportesController();

router.use(authMiddleware);
router.get('/', controller.consultar.bind(controller));
router.get('/excel', controller.exportarExcel.bind(controller));

export default router;
