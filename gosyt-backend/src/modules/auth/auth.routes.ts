import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';

const router = Router();
const controller = new AuthController();

router.post('/login', controller.login.bind(controller));
router.post('/activate', controller.activate.bind(controller));
router.post('/forgot-password', controller.forgotPassword.bind(controller));
router.post('/reset-password', controller.resetPassword.bind(controller));

router.get('/me', authMiddleware, controller.me.bind(controller));
router.patch('/change-password', authMiddleware, controller.changePassword.bind(controller));
router.patch('/profile', authMiddleware, controller.updateProfile.bind(controller));

export default router;
