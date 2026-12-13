import { Router } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  createProductReview,
  deleteReview,
  getProductReviews,
  updateReview,
} from '../services/review.service.js';

const router = Router();

router.get('/products/:id/reviews', optionalAuth, async (req, res, next) => {
  try {
    const data = await getProductReviews(req.params.id, req.user?.id || null);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.post('/products/:id/reviews', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const data = await createProductReview(req.params.id, req.user.id, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Verified review submitted.', data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/reviews/:id', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateReview(req.params.id, req.user.id, req.user.role, req.body);
    return sendSuccess(res, { message: 'Review updated.', data });
  } catch (err) {
    return next(err);
  }
});

router.delete('/reviews/:id', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const data = await deleteReview(req.params.id, req.user.id, req.user.role);
    return sendSuccess(res, { message: 'Review deleted.', data });
  } catch (err) {
    return next(err);
  }
});

export default router;
