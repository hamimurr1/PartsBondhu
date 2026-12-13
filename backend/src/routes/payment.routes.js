import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { transactionRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  getPaymentsForOrder,
  initiatePaymentForOrder,
  verifyPaymentTransaction,
} from '../services/payment.service.js';

const router = Router();
router.use(authenticate);

router.post('/initiate', transactionRateLimiter, async (req, res, next) => {
  try {
    const result = await initiatePaymentForOrder(req.user.id, req.user.role, req.body, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { statusCode: 201, message: 'Payment initiated.', data: result });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify', transactionRateLimiter, async (req, res, next) => {
  try {
    const result = await verifyPaymentTransaction(req.user.id, req.user.role, req.body, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, {
      message: result.verified ? 'Payment verified cleanly.' : 'Payment marked as failed.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:orderId', async (req, res, next) => {
  try {
    const result = await getPaymentsForOrder(req.params.orderId, req.user.id, req.user.role);
    return sendSuccess(res, { data: result });
  } catch (err) {
    return next(err);
  }
});

export default router;
