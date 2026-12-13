import { Router } from 'express';
import {
  loginController,
  logoutController,
  meController,
  registerController,
} from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.post('/register', authRateLimiter, registerController);
router.post('/login', authRateLimiter, loginController);
router.post('/logout', logoutController);
router.get('/me', authenticate, meController);

// Role-based access control (RBAC) verification endpoints
router.get('/portal/admin', authenticate, authorize('admin'), (req, res) => {
  sendSuccess(res, { message: 'Admin portal access granted.', data: { role: req.user.role } });
});
router.get('/portal/merchant', authenticate, authorize('merchant', 'individual_seller', 'admin'), (req, res) => {
  sendSuccess(res, { message: 'Seller portal access granted.', data: { role: req.user.role } });
});

export default router;
