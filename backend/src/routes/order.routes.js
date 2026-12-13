import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { transactionRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  cancelOrderForUser,
  createOrderForUser,
  getOrderDetails,
  listOrdersForUser,
} from '../services/order.service.js';

const router = Router();
router.use(authenticate);

router.post('/', transactionRateLimiter, async (req, res, next) => {
  try {
    const order = await createOrderForUser(req.user.id, req.body, {
      role: req.user.role,
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { statusCode: 201, message: 'Order created successfully.', data: { order } });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const orders = await listOrdersForUser(req.user.id);
    return sendSuccess(res, { data: { orders } });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await getOrderDetails(req.params.id, req.user.id, req.user.role);
    return sendSuccess(res, { data: { order } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/cancel', transactionRateLimiter, async (req, res, next) => {
  try {
    const order = await cancelOrderForUser(
      req.params.id,
      req.user.id,
      req.user.role,
      req.body.reason,
      { ipAddress: extractClientIp(req) }
    );
    return sendSuccess(res, { message: 'Order cancelled and inventory restored.', data: { order } });
  } catch (err) {
    return next(err);
  }
});

export default router;
