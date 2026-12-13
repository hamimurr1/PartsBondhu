import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import { getActiveShippingRules } from '../services/shipping.service.js';
import {
  createCourierPartner,
  createOrAssignShipment,
  getCourierProviderCapabilities,
  listCourierPartners,
  listShipmentsForRole,
  trackShipmentForUser,
  updateCourierPartner,
  updateShipmentStatus,
  updateShippingConfig,
} from '../services/delivery.service.js';

const router = Router();

// Public read of active couriers & active shipping rules
router.get('/couriers', async (_req, res, next) => {
  try {
    const couriers = await listCourierPartners({ includeInactive: false });
    const shippingRules = await getActiveShippingRules();
    return sendSuccess(res, {
      data: {
        couriers,
        shippingRules,
        capabilities: getCourierProviderCapabilities(),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Admin courier & shipping rules config
router.get('/couriers/all', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const couriers = await listCourierPartners({ includeInactive: true });
    const shippingRules = await getActiveShippingRules();
    return sendSuccess(res, {
      data: { couriers, shippingRules, capabilities: getCourierProviderCapabilities() },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/couriers', authenticate, authorize('admin'), writeRateLimiter, async (req, res, next) => {
  try {
    const couriers = await createCourierPartner(req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Courier partner added.', data: { couriers } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/couriers/:id', authenticate, authorize('admin'), writeRateLimiter, async (req, res, next) => {
  try {
    const couriers = await updateCourierPartner(req.params.id, req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Courier partner updated.', data: { couriers } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/shipping-config', authenticate, authorize('admin'), writeRateLimiter, async (req, res, next) => {
  try {
    const shippingRules = await updateShippingConfig(req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Platform shipping rules updated.', data: { shippingRules } });
  } catch (err) {
    return next(err);
  }
});

// Shipments CRUD & tracking
router.get('/shipments', authenticate, async (req, res, next) => {
  try {
    const shipments = await listShipmentsForRole(req.user.id, req.user.role);
    return sendSuccess(res, { data: { shipments } });
  } catch (err) {
    return next(err);
  }
});

router.get('/shipments/track/:identifier', authenticate, async (req, res, next) => {
  try {
    const shipment = await trackShipmentForUser(req.params.identifier, req.user.id, req.user.role);
    return sendSuccess(res, { data: { shipment } });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/shipments',
  authenticate,
  authorize('admin', 'merchant', 'individual_seller'),
  writeRateLimiter,
  async (req, res, next) => {
    try {
      const shipment = await createOrAssignShipment(req.body, req.user.id, req.user.role, extractClientIp(req));
      return sendSuccess(res, { statusCode: 201, message: 'Courier assigned and shipment created.', data: { shipment } });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/shipments/:id/status',
  authenticate,
  authorize('admin', 'merchant', 'individual_seller'),
  writeRateLimiter,
  async (req, res, next) => {
    try {
      const shipment = await updateShipmentStatus(
        req.params.id,
        req.body,
        req.user.id,
        req.user.role,
        extractClientIp(req)
      );
      return sendSuccess(res, { message: 'Shipment status updated.', data: { shipment } });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
