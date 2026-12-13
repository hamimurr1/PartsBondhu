import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  addCartItemForUser,
  clearCartForUser,
  getCartForUser,
  removeCartItemForUser,
  updateCartItemQuantityForUser,
} from '../services/cart.service.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const cart = await getCartForUser(req.user.id, {
      city: req.query.city || 'Dhaka',
      deliveryMethod: req.query.deliveryMethod || 'courier',
    });
    return sendSuccess(res, { data: cart });
  } catch (err) {
    return next(err);
  }
});

router.post('/items', writeRateLimiter, async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const cart = await addCartItemForUser(req.user.id, { productId, quantity });
    return sendSuccess(res, { statusCode: 201, message: 'Added to cart.', data: cart });
  } catch (err) {
    return next(err);
  }
});

router.patch('/items/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const cart = await updateCartItemQuantityForUser(req.user.id, req.params.id, req.body.quantity);
    return sendSuccess(res, { message: 'Cart updated.', data: cart });
  } catch (err) {
    return next(err);
  }
});

router.delete('/items/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const cart = await removeCartItemForUser(req.user.id, req.params.id);
    return sendSuccess(res, { message: 'Item removed from cart.', data: cart });
  } catch (err) {
    return next(err);
  }
});

router.delete('/', writeRateLimiter, async (req, res, next) => {
  try {
    const cart = await clearCartForUser(req.user.id);
    return sendSuccess(res, { message: 'Cart cleared.', data: cart });
  } catch (err) {
    return next(err);
  }
});

export default router;
