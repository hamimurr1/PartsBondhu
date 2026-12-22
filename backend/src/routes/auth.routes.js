import { Router } from 'express';
import {
  changePasswordController,
  forgotPasswordController,
  loginController,
  logoutController,
  meController,
  registerController,
  resetPasswordController,
} from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadAvatarImage } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.post('/register', authRateLimiter, uploadAvatarImage.single('avatar'), registerController);
router.post('/login', authRateLimiter, loginController);
router.post('/logout', logoutController);
router.get('/me', authenticate, meController);
router.post('/forgot-password', authRateLimiter, forgotPasswordController);
router.post('/reset-password', authRateLimiter, resetPasswordController);
router.post('/change-password', authenticate, authRateLimiter, changePasswordController);

// Role-based access control (RBAC) verification endpoints
router.get('/portal/super-admin', authenticate, authorize('super_admin'), (req, res) => {
  sendSuccess(res, { message: 'Super Admin command access granted.', data: { role: req.user.role } });
});
router.get('/portal/admin', authenticate, authorize('admin', 'super_admin'), (req, res) => {
  sendSuccess(res, { message: 'Admin portal access granted.', data: { role: req.user.role } });
});
router.get('/portal/merchant', authenticate, authorize('merchant', 'individual_seller', 'admin', 'super_admin'), (req, res) => {
  sendSuccess(res, { message: 'Seller portal access granted.', data: { role: req.user.role } });
});

export default router;
