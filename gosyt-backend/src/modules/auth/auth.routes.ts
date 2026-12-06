import { Router } from 'express';
import multer from 'multer';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = Router();
const controller = new AuthController();

router.post('/login', controller.login.bind(controller));
router.get('/activation-preview', controller.activationPreview.bind(controller));
router.post('/activate', controller.activate.bind(controller));
router.post('/forgot-password', controller.forgotPassword.bind(controller));
router.post('/reset-password', controller.resetPassword.bind(controller));

router.get('/me', authMiddleware, controller.me.bind(controller));
router.patch('/change-password', authMiddleware, controller.changePassword.bind(controller));
router.patch('/profile', authMiddleware, controller.updateProfile.bind(controller));
router.post(
  '/profile/avatar',
  authMiddleware,
  uploadAvatar.single('avatar'),
  controller.uploadAvatar.bind(controller)
);

export default router;
