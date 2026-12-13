import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadPartImage } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  createSellerProduct,
  deleteSellerProduct,
  getMerchantAnalyticsAndInventory,
  getMerchantProfileForUser,
  listMerchantProducts,
  updateMerchantProfileForUser,
  updateSellerProduct,
} from '../services/merchant.service.js';
import { listOrdersForMerchant, updateOrderStatusByMerchant } from '../services/order.service.js';

const router = Router();
router.use(authenticate, authorize('merchant', 'admin'));

router.get('/profile', async (req, res, next) => {
  try {
    const data = await getMerchantProfileForUser(req.user.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateMerchantProfileForUser(req.user.id, req.body);
    return sendSuccess(res, { message: 'Merchant shop profile updated.', data });
  } catch (err) {
    return next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const items = await listMerchantProducts(req.user.id, req.user.role);
    return sendSuccess(res, { data: { items } });
  } catch (err) {
    return next(err);
  }
});

router.post('/products', writeRateLimiter, uploadPartImage.single('image'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      const uploadedUrl = `/uploads/${req.file.filename}`;
      payload.images = [uploadedUrl, ...(Array.isArray(payload.images) ? payload.images : [])];
    }
    const product = await createSellerProduct(req.user.id, req.user.role, payload, {
      listingType: 'merchant',
      reqContext: { ipAddress: extractClientIp(req) },
    });
    return sendSuccess(res, { statusCode: 201, message: 'Product published cleanly.', data: { product } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/products/:id', writeRateLimiter, uploadPartImage.single('image'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.images = [`/uploads/${req.file.filename}`];
    }
    const product = await updateSellerProduct(req.user.id, req.user.role, req.params.id, payload, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Product updated cleanly.', data: { product } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/products/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await deleteSellerProduct(req.user.id, req.user.role, req.params.id, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Product removed from active catalog.', data });
  } catch (err) {
    return next(err);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const orders = await listOrdersForMerchant(req.user.id, req.user.role);
    return sendSuccess(res, { data: { orders } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/orders/:id/status', writeRateLimiter, async (req, res, next) => {
  try {
    const order = await updateOrderStatusByMerchant(req.params.id, req.user.id, req.user.role, req.body, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Order status updated cleanly.', data: { order } });
  } catch (err) {
    return next(err);
  }
});

router.get('/analytics', async (req, res, next) => {
  try {
    const analytics = await getMerchantAnalyticsAndInventory(req.user.id, req.user.role);
    return sendSuccess(res, { data: analytics });
  } catch (err) {
    return next(err);
  }
});

export default router;
