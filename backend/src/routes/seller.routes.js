import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadPartImage } from '../middleware/upload.middleware.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  createSellerProduct,
  deleteSellerProduct,
  getMerchantAnalyticsAndInventory,
  listMerchantProducts,
  updateSellerProduct,
} from '../services/merchant.service.js';
import { listOrdersForMerchant, updateOrderStatusByMerchant } from '../services/order.service.js';

const router = Router();
router.use(authenticate, authorize('individual_seller', 'admin'));

router.get('/profile', async (req, res, next) => {
  try {
    const [[seller]] = await pool.query(
      `SELECT ind.*, u.name AS owner_name, u.email, u.phone AS user_phone
       FROM individual_sellers ind
       INNER JOIN users u ON u.id = ind.user_id
       WHERE ind.user_id = ? LIMIT 1`,
      [req.user.id]
    );
    if (!seller) {
      return next(new AppError('Individual seller profile not found.', 404, 'SELLER_NOT_FOUND'));
    }
    return sendSuccess(res, {
      data: {
        profile: {
          id: seller.id,
          userId: seller.user_id,
          displayName: seller.display_name,
          city: seller.city,
          area: seller.area,
          phone: seller.phone || seller.user_phone,
          bio: seller.bio,
          nidVerified: Boolean(seller.nid_verified),
          approvalStatus: seller.approval_status,
          rating: Number(seller.rating),
          activeListings: Number(seller.active_listings),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile', writeRateLimiter, async (req, res, next) => {
  try {
    const [[seller]] = await pool.query('SELECT * FROM individual_sellers WHERE user_id = ? LIMIT 1', [req.user.id]);
    if (!seller) {
      return next(new AppError('Individual seller profile not found.', 404, 'SELLER_NOT_FOUND'));
    }
    await pool.query(
      'UPDATE individual_sellers SET display_name = ?, city = ?, area = ?, phone = ?, bio = ? WHERE user_id = ?',
      [
        req.body.displayName ?? seller.display_name,
        req.body.city ?? seller.city,
        req.body.area ?? seller.area,
        req.body.phone ?? seller.phone,
        req.body.bio ?? seller.bio,
        req.user.id,
      ]
    );
    return sendSuccess(res, { message: 'Seller profile updated.' });
  } catch (err) {
    return next(err);
  }
});

router.get('/listings', async (req, res, next) => {
  try {
    const items = await listMerchantProducts(req.user.id, req.user.role);
    return sendSuccess(res, { data: { items } });
  } catch (err) {
    return next(err);
  }
});

router.post('/listings', writeRateLimiter, uploadPartImage.single('image'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.images = [`/uploads/${req.file.filename}`];
    }
    const product = await createSellerProduct(req.user.id, req.user.role, payload, {
      listingType: 'individual',
      reqContext: { ipAddress: extractClientIp(req) },
    });
    return sendSuccess(res, {
      statusCode: 201,
      message:
        product.approvalStatus === 'pending'
          ? 'Listing submitted and queued for verification approval.'
          : 'Listing published to PartsBondhu marketplace.',
      data: { product },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/listings/:id', writeRateLimiter, uploadPartImage.single('image'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.images = [`/uploads/${req.file.filename}`];
    }
    const product = await updateSellerProduct(req.user.id, req.user.role, req.params.id, payload, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Listing updated.', data: { product } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/listings/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await deleteSellerProduct(req.user.id, req.user.role, req.params.id, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Listing removed.', data });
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
    return sendSuccess(res, { message: 'Order status updated.', data: { order } });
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
