import { Router } from 'express';
import { DashboardsController } from './dashboards.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';

const router = Router();
const controller = new DashboardsController();

router.use(authMiddleware);
router.get('/', controller.obtener.bind(controller));

export default router;
