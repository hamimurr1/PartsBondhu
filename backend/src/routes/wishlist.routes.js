import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { addWishlistProduct, getWishlistForUser, removeWishlistProduct } from '../services/wishlist.service.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const data = await getWishlistForUser(req.user.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.post('/:productId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await addWishlistProduct(req.user.id, req.params.productId);
    return sendSuccess(res, { statusCode: 201, message: 'Added to wishlist.', data });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:productId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await removeWishlistProduct(req.user.id, req.params.productId);
    return sendSuccess(res, { message: 'Removed from wishlist.', data });
  } catch (err) {
    return next(err);
  }
});

export default router;
