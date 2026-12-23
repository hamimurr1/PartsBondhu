import fs from 'node:fs';
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadRepairAttachment } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  addOrUpdateJobTask,
  addRepairAttachment,
  createJobCardFromBooking,
  deleteJobTask,
  getAuthorizedAttachmentStreamInfo,
  getJobCardDetail,
  listJobCardsForActor,
  transitionJobCardStatus,
  updateDiagnosisAndInspection,
} from '../services/repairJob.service.js';
import {
  addLabourCharge,
  addRepairJobPart,
  deleteLabourCharge,
  deleteRepairJobPart,
  orderJobPartsThroughMarketplace,
  updateRepairJobPartStatus,
} from '../services/repairParts.service.js';
import {
  createOrReviseEstimate,
  getEstimateDetail,
  respondToEstimate,
  sendEstimateForApproval,
} from '../services/repairEstimate.service.js';
import {
  generateRepairInvoice,
  getInvoiceDetail,
  getInvoicePdfData,
  listInvoicesForActor,
  recordOrPayRepairInvoice,
  verifyPendingRepairPayment,
} from '../services/repairInvoice.service.js';
import {
  issueWarranty,
  listWarrantiesForActor,
  reviewWarrantyClaim,
  submitWarrantyClaim,
} from '../services/warranty.service.js';
import { getVehicleRepairHistory } from '../services/vehicleHistory.service.js';
import { getAdminRepairOverview, getGarageRepairAnalytics } from '../services/repairAdmin.service.js';

const router = Router();

// --- Job Cards & Tasks ---
router.get('/repair-jobs', authenticate, async (req, res, next) => {
  try {
    const jobCards = await listJobCardsForActor(req.user, {
      status: req.query.status,
      garageId: req.query.garageId,
      vehicleId: req.query.vehicleId,
    });
    return sendSuccess(res, { data: { jobCards } });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-jobs', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await createJobCardFromBooking(req.body.bookingId, req.user, req.body, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Digital repair job card created.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-jobs/:id', authenticate, async (req, res, next) => {
  try {
    const detail = await getJobCardDetail(req.params.id, req.user);
    return sendSuccess(res, { data: detail });
  } catch (err) {
    return next(err);
  }
});

router.patch('/repair-jobs/:id/diagnosis', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await updateDiagnosisAndInspection(req.params.id, req.user, req.body, extractClientIp(req));
    return sendSuccess(res, { message: 'Inspection & diagnosis updated.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.patch('/repair-jobs/:id/status', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await transitionJobCardStatus(req.params.id, req.user, req.body, extractClientIp(req));
    return sendSuccess(res, { message: `Job card status updated to '${detail.jobCard.repairStatus}'.`, data: detail });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-jobs/:id/tasks', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await addOrUpdateJobTask(req.params.id, null, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Repair task added.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.patch('/repair-jobs/:id/tasks/:taskId', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await addOrUpdateJobTask(req.params.id, req.params.taskId, req.user, req.body);
    return sendSuccess(res, { message: 'Repair task updated.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.delete('/repair-jobs/:id/tasks/:taskId', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await deleteJobTask(req.params.id, req.params.taskId, req.user);
    return sendSuccess(res, { message: 'Repair task removed.', data: detail });
  } catch (err) {
    return next(err);
  }
});

// --- Private Authorized Attachments ---
router.post('/repair-jobs/:id/attachments', authenticate, writeRateLimiter, uploadRepairAttachment.single('file'), async (req, res, next) => {
  try {
    const detail = await addRepairAttachment(req.params.id, req.user, req.body, req.file);
    return sendSuccess(res, { statusCode: 201, message: 'Inspection attachment uploaded securely.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-jobs/attachments/:attachmentId/file', authenticate, async (req, res, next) => {
  try {
    const info = await getAuthorizedAttachmentStreamInfo(req.params.attachmentId, req.user);
    res.setHeader('Content-Type', info.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return fs.createReadStream(info.fullPath).pipe(res);
  } catch (err) {
    return next(err);
  }
});

// --- Parts, Marketplace Ordering & Labour Charges ---
router.post('/repair-jobs/:id/parts', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await addRepairJobPart(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Part added to repair job card.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.patch('/repair-jobs/:id/parts/:partRowId', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await updateRepairJobPartStatus(req.params.id, req.params.partRowId, req.user, req.body);
    return sendSuccess(res, { message: 'Repair part status updated.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.delete('/repair-jobs/:id/parts/:partRowId', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await deleteRepairJobPart(req.params.id, req.params.partRowId, req.user);
    return sendSuccess(res, { message: 'Part removed from job card.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-jobs/:id/parts/order', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const result = await orderJobPartsThroughMarketplace(req.params.id, req.user, req.body, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Required spare parts ordered via PartsBondhu Marketplace.', data: result });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-jobs/:id/labour', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await addLabourCharge(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Labour charge recorded.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.delete('/repair-jobs/:id/labour/:labourId', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await deleteLabourCharge(req.params.id, req.params.labourId, req.user);
    return sendSuccess(res, { message: 'Labour charge removed.', data: detail });
  } catch (err) {
    return next(err);
  }
});

// --- Estimates & Approval ---
router.post('/repair-jobs/:id/estimates', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const data = await createOrReviseEstimate(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: `Estimate ${data.estimateNumber} saved.`, data });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-estimates/:id', authenticate, async (req, res, next) => {
  try {
    const estimate = await getEstimateDetail(req.params.id, req.user);
    return sendSuccess(res, { data: { estimate } });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-estimates/:id/send', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await sendEstimateForApproval(req.params.id, req.user);
    return sendSuccess(res, { message: 'Estimate sent to customer for approval.', data: detail });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-estimates/:id/respond', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const detail = await respondToEstimate(req.params.id, req.user, req.body);
    return sendSuccess(res, { message: 'Estimate decision recorded.', data: detail });
  } catch (err) {
    return next(err);
  }
});

// --- Invoices, PDF Download & Payments ---
router.post('/repair-jobs/:id/invoices', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const invoice = await generateRepairInvoice(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: `Invoice ${invoice.invoice_number} issued.`, data: { invoice } });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-invoices', authenticate, async (req, res, next) => {
  try {
    const invoices = await listInvoicesForActor(req.user);
    return sendSuccess(res, { data: { invoices } });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-invoices/:id', authenticate, async (req, res, next) => {
  try {
    const invoice = await getInvoiceDetail(req.params.id, req.user);
    return sendSuccess(res, { data: { invoice } });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-invoices/:id/pdf', authenticate, async (req, res, next) => {
  try {
    const { buffer, filename } = await getInvoicePdfData(req.params.id, req.user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-invoices/:id/payments', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const invoice = await recordOrPayRepairInvoice(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Repair invoice payment recorded.', data: { invoice } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/repair-payments/:paymentId/verify', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const invoice = await verifyPendingRepairPayment(req.params.paymentId, req.user);
    return sendSuccess(res, { message: 'Repair payment verified.', data: { invoice } });
  } catch (err) {
    return next(err);
  }
});

// --- Warranties & Claims ---
router.post('/repair-jobs/:id/warranties', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const warranty = await issueWarranty(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Warranty issued.', data: { warranty } });
  } catch (err) {
    return next(err);
  }
});

router.get('/repair-warranties', authenticate, async (req, res, next) => {
  try {
    const warranties = await listWarrantiesForActor(req.user, req.query);
    return sendSuccess(res, { data: { warranties } });
  } catch (err) {
    return next(err);
  }
});

router.post('/repair-warranties/:id/claims', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const claim = await submitWarrantyClaim(req.params.id, req.user, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Warranty claim submitted.', data: { claim } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/repair-warranty-claims/:claimId/review', authenticate, writeRateLimiter, async (req, res, next) => {
  try {
    const claim = await reviewWarrantyClaim(req.params.claimId, req.user, req.body);
    return sendSuccess(res, { message: `Warranty claim updated to '${claim.claim_status}'.`, data: { claim } });
  } catch (err) {
    return next(err);
  }
});

// --- Vehicle Repair History ---
router.get('/vehicles/:vehicleId/history', authenticate, async (req, res, next) => {
  try {
    const history = await getVehicleRepairHistory(req.params.vehicleId, req.user);
    return sendSuccess(res, { data: history });
  } catch (err) {
    return next(err);
  }
});

// --- Analytics & Admin / Super Admin Oversight ---
router.get('/repair-analytics/garage', authenticate, authorize('garage_owner', 'admin', 'super_admin'), async (req, res, next) => {
  try {
    const analytics = await getGarageRepairAnalytics(req.user);
    return sendSuccess(res, { data: { analytics } });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/repairs/overview', authenticate, authorize('admin', 'super_admin'), async (_req, res, next) => {
  try {
    const data = await getAdminRepairOverview();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.get('/super-admin/repairs/overview', authenticate, authorize('super_admin'), async (_req, res, next) => {
  try {
    const data = await getAdminRepairOverview();
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

export default router;
