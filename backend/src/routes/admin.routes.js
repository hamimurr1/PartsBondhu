import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp, logAuditAction } from '../services/audit.service.js';
import {
  listProvidersAdmin,
  listServiceBookingsAdmin,
  reviewProviderDocumentAdmin,
  updateGarageVerificationAdmin,
  updateMechanicVerificationAdmin,
} from '../services/providerAdmin.service.js';
import {
  createBannerAdmin,
  createTaxonomyItemAdmin,
  deleteBannerAdmin,
  getAdminOverviewAndAnalytics,
  getTaxonomiesAdmin,
  listAllUsersAdmin,
  listBanners,
  listMerchantsAndSellersAdmin,
  listOrdersAndPaymentsAdmin,
  listProductsAdmin,
  listReviewsAndComplaintsAdmin,
  moderateReviewAdmin,
  processOrderRefundAdmin,
  resolveComplaintAdmin,
  sendAdminAnnouncement,
  updateBannerAdmin,
  updateMerchantApprovalAdmin,
  updateSellerApprovalAdmin,
  updateUserAdmin,
} from '../services/admin.service.js';

const router = Router();
router.use(authenticate, authorize('admin', 'super_admin'));

// Overview & Platform Analytics
router.get('/overview', async (_req, res, next) => {
  try {
    const data = await getAdminOverviewAndAnalytics();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

// Users & Accounts Management
router.get('/users', async (req, res, next) => {
  try {
    const users = await listAllUsersAdmin({ role: req.query.role, search: req.query.search });
    return sendSuccess(res, { data: { users } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const user = await updateUserAdmin(req.params.id, req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'User account updated.', data: { user } });
  } catch (err) {
    return next(err);
  }
});

// Merchants & Individual Sellers Verification
router.get('/sellers-overview', async (_req, res, next) => {
  try {
    const data = await listMerchantsAndSellersAdmin();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/merchants/:id/approval', writeRateLimiter, async (req, res, next) => {
  try {
    const status = String(req.body.approvalStatus || '').toLowerCase();
    const data = await updateMerchantApprovalAdmin(req.params.id, status, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: `Merchant status set to ${status}.`, data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/sellers/:id/approval', writeRateLimiter, async (req, res, next) => {
  try {
    const status = String(req.body.approvalStatus || '').toLowerCase();
    const data = await updateSellerApprovalAdmin(req.params.id, status, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: `Individual seller status set to ${status}.`, data });
  } catch (err) {
    return next(err);
  }
});

// Products Moderation
router.get('/products', async (_req, res, next) => {
  try {
    const items = await listProductsAdmin();
    return sendSuccess(res, { data: { items } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/products/:id/approval', writeRateLimiter, async (req, res, next) => {
  try {
    const status = String(req.body.approvalStatus || '').toLowerCase();
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return next(new AppError('Invalid approvalStatus.', 400, 'VALIDATION_ERROR'));
    }
    const [result] = await pool.query('UPDATE products SET approval_status = ? WHERE id = ?', [status, req.params.id]);
    if (result.affectedRows === 0) return next(new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND'));
    await logAuditAction({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'PRODUCT_APPROVAL_UPDATED',
      entityType: 'product',
      entityId: req.params.id,
      ipAddress: extractClientIp(req),
      details: { approvalStatus: status },
    });
    return sendSuccess(res, { message: `Product approval set to ${status}.`, data: { id: req.params.id, approvalStatus: status } });
  } catch (err) {
    return next(err);
  }
});

// Orders, Payments & Refunds Oversight
router.get('/orders-payments', async (_req, res, next) => {
  try {
    const data = await listOrdersAndPaymentsAdmin();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/orders/:id/refund', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await processOrderRefundAdmin(req.params.id, req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Order refund processed.', data });
  } catch (err) {
    return next(err);
  }
});

// Taxonomies (Categories, Machine Brands & Models)
router.get('/taxonomies', async (_req, res, next) => {
  try {
    const data = await getTaxonomiesAdmin();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.post('/taxonomies/:kind', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await createTaxonomyItemAdmin(req.params.kind, req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Taxonomy updated.', data });
  } catch (err) {
    return next(err);
  }
});

// Rare Parts Oversight
router.patch('/rare-requests/:id/status', writeRateLimiter, async (req, res, next) => {
  try {
    const status = String(req.body.status || '').toLowerCase();
    if (!['pending', 'offers_received', 'fulfilled', 'closed'].includes(status)) {
      return next(new AppError('Invalid rare request status.', 400, 'VALIDATION_ERROR'));
    }
    await pool.query('UPDATE rare_part_requests SET status = ? WHERE id = ?', [status, req.params.id]);
    await logAuditAction({
      actorUserId: req.user.id,
      actorRole: 'admin',
      action: 'RARE_REQUEST_STATUS_UPDATED',
      entityType: 'rare_part_request',
      entityId: req.params.id,
      ipAddress: extractClientIp(req),
      details: { status },
    });
    return sendSuccess(res, { message: 'Rare request status updated.', data: { id: req.params.id, status } });
  } catch (err) {
    return next(err);
  }
});

// Reviews & Complaints Moderation
router.get('/moderation', async (_req, res, next) => {
  try {
    const data = await listReviewsAndComplaintsAdmin();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/reviews/:id/moderation', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await moderateReviewAdmin(req.params.id, req.body.status, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Review moderation status updated.', data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/complaints/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await resolveComplaintAdmin(req.params.id, req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Complaint updated.', data });
  } catch (err) {
    return next(err);
  }
});

// Banners & Announcements
router.get('/banners', async (_req, res, next) => {
  try {
    const banners = await listBanners({ activeOnly: false });
    return sendSuccess(res, { data: { banners } });
  } catch (err) {
    return next(err);
  }
});

router.post('/banners', writeRateLimiter, async (req, res, next) => {
  try {
    const banners = await createBannerAdmin(req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Promotional banner created.', data: { banners } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/banners/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const banners = await updateBannerAdmin(req.params.id, req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Banner updated.', data: { banners } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/banners/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const banners = await deleteBannerAdmin(req.params.id, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Banner deleted.', data: { banners } });
  } catch (err) {
    return next(err);
  }
});

router.post('/announcements', writeRateLimiter, async (req, res, next) => {
  try {
    const result = await sendAdminAnnouncement(req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: `Announcement sent to ${result.sentCount} user(s).`, data: result });
  } catch (err) {
    return next(err);
  }
});

// Audit Logs
router.get('/audit-logs', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT al.*, u.name AS actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC, al.id DESC LIMIT 150`
    );
    return sendSuccess(res, { data: { logs: rows } });
  } catch (err) {
    return next(err);
  }
});

// Phase 5: Garage & Mechanic Verification & Service Bookings Oversight
router.get('/providers', async (req, res, next) => {
  try {
    const data = await listProvidersAdmin({
      type: req.query.type || 'all',
      status: req.query.status || '',
      search: req.query.search || '',
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/providers/garages/:id/verification', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateGarageVerificationAdmin(
      req.params.id,
      req.body,
      req.user.id,
      req.user.role,
      extractClientIp(req)
    );
    return sendSuccess(res, { message: `Garage verification updated to ${data.verificationStatus}.`, data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/providers/mechanics/:id/verification', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateMechanicVerificationAdmin(
      req.params.id,
      req.body,
      req.user.id,
      req.user.role,
      extractClientIp(req)
    );
    return sendSuccess(res, { message: `Mechanic verification updated to ${data.verificationStatus}.`, data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/providers/documents/:kind/:docId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await reviewProviderDocumentAdmin(
      req.params.kind,
      req.params.docId,
      req.body,
      req.user.id,
      req.user.role,
      extractClientIp(req)
    );
    return sendSuccess(res, { message: `Document review set to ${data.status}.`, data });
  } catch (err) {
    return next(err);
  }
});

router.get('/service-bookings', async (req, res, next) => {
  try {
    const bookings = await listServiceBookingsAdmin({
      status: req.query.status || '',
      search: req.query.search || '',
      limit: req.query.limit || 50,
    });
    return sendSuccess(res, { data: { bookings } });
  } catch (err) {
    return next(err);
  }
});

export default router;
