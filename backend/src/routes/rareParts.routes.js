import { Router } from 'express';
import { authenticate, authorize, optionalAuth } from '../middleware/auth.middleware.js';
import { transactionRateLimiter, writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadPartImage } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  createOfferForRequest,
  createRarePartRequest,
  getRarePartRequestById,
  listOffersForUser,
  listRarePartRequests,
  updateRarePartOffer,
} from '../services/rareParts.service.js';

const router = Router();

router.get('/requests', optionalAuth, async (req, res, next) => {
  try {
    const mineOnly = req.query.mine === 'true';
    const requests = await listRarePartRequests({ mineOnly, userId: req.user?.id || null });
    return sendSuccess(res, { data: { requests } });
  } catch (err) {
    return next(err);
  }
});

router.get('/requests/:id', async (req, res, next) => {
  try {
    const request = await getRarePartRequestById(req.params.id);
    return sendSuccess(res, { data: { request } });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/requests',
  authenticate,
  writeRateLimiter,
  uploadPartImage.single('image'),
  async (req, res, next) => {
    try {
      const payload = { ...req.body };
      if (req.file) {
        payload.referenceImage = `/uploads/${req.file.filename}`;
      }
      const request = await createRarePartRequest(req.user.id, payload, {
        role: req.user.role,
        ipAddress: extractClientIp(req),
      });
      return sendSuccess(res, { statusCode: 201, message: 'Rare part request submitted.', data: { request } });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/requests/:id/offers',
  authenticate,
  authorize('merchant', 'individual_seller', 'admin'),
  transactionRateLimiter,
  async (req, res, next) => {
    try {
      const offer = await createOfferForRequest(req.params.id, req.user.id, req.user.role, req.body, {
        ipAddress: extractClientIp(req),
      });
      return sendSuccess(res, { statusCode: 201, message: 'Seller offer submitted.', data: { offer } });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/offers', authenticate, async (req, res, next) => {
  try {
    const offers = await listOffersForUser(req.user.id, req.user.role);
    return sendSuccess(res, { data: { offers } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/offers/:id', authenticate, transactionRateLimiter, async (req, res, next) => {
  try {
    const offer = await updateRarePartOffer(req.params.id, req.user.id, req.user.role, req.body, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Offer updated cleanly.', data: { offer } });
  } catch (err) {
    return next(err);
  }
});

export default router;
