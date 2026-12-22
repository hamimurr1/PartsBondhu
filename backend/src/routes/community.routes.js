import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { listBanners } from '../services/admin.service.js';

const router = Router();

// Public active promotional banners
router.get('/banners', async (_req, res, next) => {
  try {
    const banners = await listBanners({ activeOnly: true });
    return sendSuccess(res, { data: { banners } });
  } catch (err) {
    return next(err);
  }
});

// Public platform maintenance status (non-sensitive)
router.get('/system/public-status', async (_req, res, next) => {
  try {
    const [[row]] = await pool.query(
      "SELECT platform_name, maintenance_mode, maintenance_message FROM platform_settings WHERE id = 'default' LIMIT 1"
    );
    return sendSuccess(res, {
      data: {
        platformName: row?.platform_name || 'PartsBondhu',
        maintenanceMode: Boolean(row?.maintenance_mode),
        maintenanceMessage: row?.maintenance_message || null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Authenticated customer complaint submission
router.post('/complaints', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const subject = String(req.body.subject || '').trim();
    const description = String(req.body.description || '').trim();
    if (subject.length < 4 || description.length < 8) {
      return next(new AppError('Subject and detailed description are required.', 400, 'VALIDATION_ERROR'));
    }
    const category = [
      'counterfeit',
      'damaged',
      'delivery_issue',
      'seller_conduct',
      'payment',
      'garage_service',
      'mechanic_conduct',
      'other',
    ].includes(
      req.body.category
    )
      ? req.body.category
      : 'other';
    const id = `CMP-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`;
    await pool.query(
      `INSERT INTO complaints (id, user_id, order_id, product_id, subject, description, category, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
      [id, req.user.id, req.body.orderId || null, req.body.productId || null, subject, description, category]
    );
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Complaint submitted for admin review.',
      data: { id, subject, category, status: 'open' },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
