import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { createNotification } from './notification.service.js';
import { logAuditAction } from './audit.service.js';
import { assertJobCardAccess } from './repairAuth.helper.js';

export async function issueWarranty(jobCardId, actorUser, body = {}) {
  const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isAdmin) {
    throw new AppError('Only authorized garages, mechanics, or admins can issue repair warranties.', 403, 'FORBIDDEN');
  }

  const warrantyType = ['spare_part', 'repair_service', 'combined'].includes(body.warrantyType)
    ? body.warrantyType
    : 'repair_service';
  const description = String(body.description || body.warrantyDescription || '').trim();
  const terms = String(body.terms || 'Covers workmanship and genuine parts replacement within coverage period.').trim();

  if (description.length < 4) {
    throw new AppError('Warranty description is required.', 400, 'VALIDATION_ERROR');
  }

  const startDate = body.startDate ? String(body.startDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const durationDays = Math.max(7, Math.min(1825, Number(body.durationDays) || 90));
  const endDate = body.endDate
    ? String(body.endDate).slice(0, 10)
    : new Date(new Date(startDate).getTime() + durationDays * 86400000).toISOString().slice(0, 10);

  if (new Date(endDate) <= new Date(startDate)) {
    throw new AppError('Warranty end date must be after start date.', 400, 'VALIDATION_ERROR');
  }

  const id = `RW-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

  await pool.query(
    `INSERT INTO repair_warranties
      (id, job_card_id, customer_id, vehicle_id, product_id, warranty_type, warranty_description, start_date, end_date, warranty_status, terms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    [id, row.id, row.customer_id, row.vehicle_id || null, body.productId || null, warrantyType, description, startDate, endDate, terms]
  );

  if (body.jobPartId) {
    await pool.query('UPDATE repair_job_parts SET warranty_id = ? WHERE id = ? AND job_card_id = ?', [id, body.jobPartId, row.id]);
  }

  await createNotification({
    userId: row.customer_id,
    type: 'warranty_update',
    title: `Warranty Issued (${row.job_card_number})`,
    message: `${description} — valid until ${endDate}.`,
    linkUrl: `/repair-jobs/${row.id}`,
    referenceType: 'repair_warranty',
    referenceId: id,
  });

  await logAuditAction({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'WARRANTY_ISSUED',
    entityType: 'repair_warranty',
    entityId: id,
    details: { jobCardId: row.id, warrantyType, startDate, endDate },
  });

  const [[created]] = await pool.query('SELECT * FROM repair_warranties WHERE id = ?', [id]);
  return created;
}

export async function listWarrantiesForActor(actorUser, filters = {}) {
  const role = actorUser?.role;
  const whereParts = [];
  const params = [];

  if (role === 'admin' || role === 'super_admin') {
    whereParts.push('1 = 1');
  } else if (role === 'garage_owner') {
    whereParts.push('(g.owner_user_id = ? OR rw.customer_id = ?)');
    params.push(actorUser.id, actorUser.id);
  } else if (role === 'mechanic') {
    whereParts.push('(am.user_id = ? OR bm.user_id = ? OR rw.customer_id = ?)');
    params.push(actorUser.id, actorUser.id, actorUser.id);
  } else {
    whereParts.push('rw.customer_id = ?');
    params.push(actorUser.id);
  }

  if (filters.jobCardId) {
    whereParts.push('rw.job_card_id = ?');
    params.push(filters.jobCardId);
  }
  if (filters.vehicleId) {
    whereParts.push('rw.vehicle_id = ?');
    params.push(filters.vehicleId);
  }
  if (filters.status) {
    whereParts.push('rw.warranty_status = ?');
    params.push(filters.status);
  }
  if (filters.expiringSoon === 'true' || filters.expiringSoon === true) {
    whereParts.push("rw.warranty_status = 'active' AND rw.end_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 14 DAY)");
  }

  const [warranties] = await pool.query(
    `SELECT rw.*,
            CASE WHEN rw.warranty_status = 'active' AND rw.end_date < CURDATE() THEN 'expired' ELSE rw.warranty_status END AS effective_status,
            DATEDIFF(rw.end_date, CURDATE()) AS days_remaining,
            rjc.job_card_number, rjc.garage_id,
            g.name AS garage_name, cu.name AS customer_name,
            cv.brand_name AS vehicle_brand, cv.model_name AS vehicle_model, cv.registration_no
     FROM repair_warranties rw
     INNER JOIN repair_job_cards rjc ON rjc.id = rw.job_card_id
     INNER JOIN service_bookings sb ON sb.id = rjc.booking_id
     INNER JOIN users cu ON cu.id = rw.customer_id
     LEFT JOIN garages g ON g.id = rjc.garage_id
     LEFT JOIN mechanics am ON am.id = rjc.assigned_mechanic_id
     LEFT JOIN mechanics bm ON bm.id = sb.mechanic_id
     LEFT JOIN customer_vehicles cv ON cv.id = rw.vehicle_id
     WHERE ${whereParts.join(' AND ')}
     ORDER BY rw.end_date ASC`,
    params
  );

  if (warranties.length === 0) return [];
  const wIds = warranties.map((w) => w.id);
  const [claims] = await pool.query(
    `SELECT * FROM repair_warranty_claims WHERE warranty_id IN (${wIds.map(() => '?').join(',')}) ORDER BY created_at DESC`,
    wIds
  );

  const claimMap = new Map();
  for (const c of claims) {
    if (!claimMap.has(c.warranty_id)) claimMap.set(c.warranty_id, []);
    claimMap.get(c.warranty_id).push(c);
  }

  return warranties.map((w) => ({
    ...w,
    warranty_status: w.effective_status,
    claims: claimMap.get(w.id) || [],
  }));
}

export async function submitWarrantyClaim(warrantyId, actorUser, body = {}) {
  const [[warranty]] = await pool.query('SELECT * FROM repair_warranties WHERE id = ? LIMIT 1', [warrantyId]);
  if (!warranty) throw new AppError('Warranty record not found.', 404, 'WARRANTY_NOT_FOUND');

  if (warranty.customer_id !== actorUser.id && !['admin', 'super_admin'].includes(actorUser.role)) {
    throw new AppError('Only the warranty holder customer can file a warranty claim.', 403, 'FORBIDDEN');
  }
  if (warranty.warranty_status === 'voided') {
    throw new AppError('Voided warranties cannot be claimed.', 400, 'WARRANTY_VOIDED');
  }
  if (new Date(warranty.end_date) < new Date(new Date().toISOString().slice(0, 10))) {
    throw new AppError('This warranty has already expired.', 400, 'WARRANTY_EXPIRED');
  }

  const issueDescription = String(body.issueDescription || '').trim();
  if (issueDescription.length < 8) {
    throw new AppError('Please describe the recurring issue clearly (at least 8 characters).', 400, 'VALIDATION_ERROR');
  }

  const claimId = `RWC-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
  await pool.query(
    `INSERT INTO repair_warranty_claims (id, warranty_id, job_card_id, customer_id, issue_description, claim_status)
     VALUES (?, ?, ?, ?, ?, 'submitted')`,
    [claimId, warranty.id, warranty.job_card_id, warranty.customer_id, issueDescription]
  );

  const { row } = await assertJobCardAccess(warranty.job_card_id, actorUser);
  if (row.garage_owner_user_id) {
    await createNotification({
      userId: row.garage_owner_user_id,
      type: 'warranty_update',
      title: `New Warranty Claim (${row.job_card_number})`,
      message: `Customer submitted a warranty claim: "${issueDescription.slice(0, 110)}"`,
      linkUrl: `/repair-jobs/${row.id}`,
      referenceType: 'repair_warranty_claim',
      referenceId: claimId,
    });
  }

  await logAuditAction({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'WARRANTY_CLAIM_SUBMITTED',
    entityType: 'repair_warranty_claim',
    entityId: claimId,
    details: { warrantyId: warranty.id, jobCardId: warranty.job_card_id },
  });

  const [[claim]] = await pool.query('SELECT * FROM repair_warranty_claims WHERE id = ?', [claimId]);
  return claim;
}

export async function reviewWarrantyClaim(claimId, actorUser, body = {}) {
  const [[claim]] = await pool.query('SELECT * FROM repair_warranty_claims WHERE id = ? LIMIT 1', [claimId]);
  if (!claim) throw new AppError('Warranty claim not found.', 404, 'CLAIM_NOT_FOUND');

  const { row, isGarageOwner, isAdmin } = await assertJobCardAccess(claim.job_card_id, actorUser);
  if (!isGarageOwner && !isAdmin) {
    throw new AppError('Only the workshop owner or platform administrator can review warranty claims.', 403, 'FORBIDDEN');
  }

  const nextStatus = ['under_review', 'approved', 'rejected', 'resolved'].includes(body.claimStatus)
    ? body.claimStatus
    : null;
  if (!nextStatus) {
    throw new AppError('Invalid claimStatus.', 400, 'VALIDATION_ERROR');
  }

  const notes = body.resolutionNotes ? String(body.resolutionNotes).trim().slice(0, 500) : null;
  await pool.query(
    `UPDATE repair_warranty_claims
     SET claim_status = ?, resolution_notes = ?, reviewed_by = ?, reviewed_at = NOW()
     WHERE id = ?`,
    [nextStatus, notes, actorUser.id, claim.id]
  );

  if (nextStatus === 'resolved') {
    await pool.query(`UPDATE repair_warranties SET warranty_status = 'claimed' WHERE id = ?`, [claim.warranty_id]);
  }

  await createNotification({
    userId: claim.customer_id,
    type: 'warranty_update',
    title: `Warranty Claim ${nextStatus.replace('_', ' ').toUpperCase()}`,
    message: notes || `Your warranty claim for job ${row.job_card_number} is now ${nextStatus}.`,
    linkUrl: `/repair-jobs/${row.id}`,
    referenceType: 'repair_warranty_claim',
    referenceId: claim.id,
  });

  await logAuditAction({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'WARRANTY_CLAIM_REVIEWED',
    entityType: 'repair_warranty_claim',
    entityId: claim.id,
    details: { claimStatus: nextStatus, notes },
  });

  const [[updated]] = await pool.query('SELECT * FROM repair_warranty_claims WHERE id = ?', [claim.id]);
  return updated;
}
