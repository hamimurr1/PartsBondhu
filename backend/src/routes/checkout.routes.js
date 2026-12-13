import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { transactionRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { validateCheckoutForUser } from '../services/order.service.js';

const router = Router();
router.use(authenticate);

router.post('/validate', transactionRateLimiter, async (req, res, next) => {
  try {
    const result = await validateCheckoutForUser(req.user.id, req.body);
    return sendSuccess(res, { data: result });
  } catch (err) {
    return next(err);
  }
});

export default router;
