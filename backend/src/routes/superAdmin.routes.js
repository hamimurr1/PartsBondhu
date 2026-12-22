import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import { getAdminOverviewAndAnalytics } from '../services/admin.service.js';
import {
  listProvidersAdmin,
  listServiceBookingsAdmin,
  reviewProviderDocumentAdmin,
  updateGarageVerificationAdmin,
  updateMechanicVerificationAdmin,
} from '../services/providerAdmin.service.js';
import {
  createVerifiedDatabaseBackup,
  getDatabaseHealthAndStats,
  listDatabaseBackups,
  listDatabaseTablesWithCounts,
  restoreDatabaseFromBackup,
} from '../services/backup.service.js';
import {
  getOrderDetailSuperAdmin,
  getSuperAdminOverview,
  getSystemSettingsAndStatus,
  getUserDetailSuperAdmin,
  listAuditLogsSuperAdmin,
  listOrdersSuperAdmin,
  listPaymentsSuperAdmin,
  listProductsAndInventorySuperAdmin,
  listShipmentsSuperAdmin,
  listUsersSuperAdmin,
  updateSystemSettingsSuperAdmin,
  updateUserAccountStatusSuperAdmin,
} from '../services/superAdmin.service.js';

const router = Router();
router.use(authenticate, authorize('super_admin'));

router.get('/overview', async (req, res, next) => {
  try {
    const data = await getSuperAdminOverview({
      range: req.query.range || 'all',
      startDate: req.query.startDate || '',
      endDate: req.query.endDate || '',
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/analytics', async (_req, res, next) => {
  try {
    const data = await getAdminOverviewAndAnalytics();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

// Global User Management
router.get('/users', async (req, res, next) => {
  try {
    const data = await listUsersSuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      role: req.query.role,
      status: req.query.status,
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/users/:id', async (req, res, next) => {
  try {
    const data = await getUserDetailSuperAdmin(req.params.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/status', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateUserAccountStatusSuperAdmin(
      req.params.id,
      req.body,
      req.user.id,
      extractClientIp(req)
    );
    return sendSuccess(res, {
      message: `Account status updated cleanly.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
});

// Global Order Monitoring & CSV Export
router.get('/orders', async (req, res, next) => {
  try {
    const exportCsv = req.query.export === 'csv';
    const data = await listOrdersSuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      status: req.query.status,
      paymentStatus: req.query.paymentStatus,
      range: req.query.range,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      exportCsv,
    });

    if (exportCsv) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="partsbondhu-orders-export.csv"');
      return res.status(200).send(data.csv);
    }

    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/orders/:id', async (req, res, next) => {
  try {
    const data = await getOrderDetailSuperAdmin(req.params.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

// Global Products & Inventory Monitoring
router.get('/products', async (req, res, next) => {
  try {
    const data = await listProductsAndInventorySuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      approvalStatus: req.query.approvalStatus,
      stockFilter: req.query.stockFilter,
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/inventory', async (req, res, next) => {
  try {
    const data = await listProductsAndInventorySuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      stockFilter: req.query.stockFilter || 'low',
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

// Financial & Delivery Monitoring
router.get('/payments', async (req, res, next) => {
  try {
    const data = await listPaymentsSuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      method: req.query.method,
      status: req.query.status,
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/shipments', async (req, res, next) => {
  try {
    const data = await listShipmentsSuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

// Security & Audit Logs (Read-only)
router.get('/audit-logs', async (req, res, next) => {
  try {
    const data = await listAuditLogsSuperAdmin({
      page: req.query.page,
      limit: req.query.limit,
      action: req.query.action,
      search: req.query.search,
      securityOnly: req.query.securityOnly === 'true',
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

// Database Health & Backup Operations
router.get('/database/health', async (_req, res, next) => {
  try {
    const data = await getDatabaseHealthAndStats();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/database/tables', async (_req, res, next) => {
  try {
    const tables = await listDatabaseTablesWithCounts();
    return sendSuccess(res, { data: { tables } });
  } catch (err) {
    return next(err);
  }
});

router.get('/database/backups', async (_req, res, next) => {
  try {
    const backups = await listDatabaseBackups();
    return sendSuccess(res, { data: { backups } });
  } catch (err) {
    return next(err);
  }
});

router.post('/database/backups', writeRateLimiter, async (req, res, next) => {
  try {
    const backup = await createVerifiedDatabaseBackup(
      req.user.id,
      req.body,
      extractClientIp(req)
    );
    return sendSuccess(res, { statusCode: 201, message: 'Verified database backup created.', data: { backup } });
  } catch (err) {
    return next(err);
  }
});

router.post('/database/restore', writeRateLimiter, async (req, res, next) => {
  try {
    const result = await restoreDatabaseFromBackup(req.user.id, req.body, extractClientIp(req));
    return sendSuccess(res, {
      message: 'Database restored from verified backup cleanly (pre-restore safety backup created).',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

// System Status & Settings
router.get('/system/status', async (_req, res, next) => {
  try {
    const data = await getSystemSettingsAndStatus();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const data = await getSystemSettingsAndStatus();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/settings', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateSystemSettingsSuperAdmin(req.body, req.user.id, extractClientIp(req));
    return sendSuccess(res, { message: 'Platform system settings updated.', data });
  } catch (err) {
    return next(err);
  }
});

// Phase 5: Garage & Mechanic Provider Verification & Booking Oversight (Super Admin)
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
      'super_admin',
      extractClientIp(req)
    );
    return sendSuccess(res, { message: `Garage status set to ${data.verificationStatus}.`, data });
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
      'super_admin',
      extractClientIp(req)
    );
    return sendSuccess(res, { message: `Mechanic status set to ${data.verificationStatus}.`, data });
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
      'super_admin',
      extractClientIp(req)
    );
    return sendSuccess(res, { message: `Document review updated.`, data });
  } catch (err) {
    return next(err);
  }
});

router.get('/service-bookings', async (req, res, next) => {
  try {
    const bookings = await listServiceBookingsAdmin({
      status: req.query.status || '',
      search: req.query.search || '',
      limit: req.query.limit || 100,
    });
    return sendSuccess(res, { data: { bookings } });
  } catch (err) {
    return next(err);
  }
});

export default router;
