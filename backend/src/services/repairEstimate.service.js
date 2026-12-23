import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { createNotification } from './notification.service.js';
import { logAuditAction } from './audit.service.js';
import { assertJobCardAccess } from './repairAuth.helper.js';
import { getJobCardDetail } from './repairJob.service.js';

export async function createOrReviseEstimate(jobCardId, actorUser, body = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser, conn, { lock: true });
    if (!isProvider && !isAdmin) {
      throw new AppError('Only authorized garage owners or assigned mechanics can create repair estimates.', 403, 'FORBIDDEN');
    }
    if (['cancelled', 'closed', 'invoiced'].includes(row.repair_status)) {
      throw new AppError(`Cannot create or revise estimate when job card is '${row.repair_status}'.`, 400, 'INVALID_JOB_STATUS');
    }

    const [parts] = await conn.query('SELECT * FROM repair_job_parts WHERE job_card_id = ? ORDER BY created_at ASC', [row.id]);
    const [labour] = await conn.query('SELECT * FROM repair_labour_charges WHERE job_card_id = ? ORDER BY created_at ASC', [row.id]);

    const extraItems = Array.isArray(body.extraItems) ? body.extraItems : [];
    const validatedExtras = [];
    let computedAdditional = 0;

    for (const raw of extraItems) {
      const desc = String(raw?.description || '').trim();
      const qty = Math.max(0.25, Math.min(100, Number(raw?.quantity) || 1));
      const unitPrice = Math.max(0, Number(raw?.unitPrice) || 0);
      const itemType = raw?.itemType === 'diagnostic' ? 'diagnostic' : 'additional_fee';
      if (desc.length < 2) continue;
      const lineTotal = Math.round(qty * unitPrice * 100) / 100;
      computedAdditional += lineTotal;
      validatedExtras.push({ itemType, description: desc, quantity: qty, unitPrice, totalPrice: lineTotal });
    }

    if (validatedExtras.length === 0 && Number(body.additionalCharges) > 0) {
      const charge = Math.round(Number(body.additionalCharges) * 100) / 100;
      computedAdditional = charge;
      validatedExtras.push({
        itemType: 'additional_fee',
        description: String(body.additionalChargeLabel || 'Diagnostic & Workshop Inspection Fee').trim(),
        quantity: 1,
        unitPrice: charge,
        totalPrice: charge,
      });
    }

    const partsTotal = Math.round(parts.reduce((acc, p) => acc + Number(p.total_price || 0), 0) * 100) / 100;
    const labourTotal = Math.round(labour.reduce((acc, l) => acc + Number(l.total_amount || 0), 0) * 100) / 100;
    const additionalCharges = Math.round(computedAdditional * 100) / 100;
    const subtotal = partsTotal + labourTotal + additionalCharges;

    if (subtotal <= 0) {
      throw new AppError('Add at least one part, labour item, or diagnostic charge before creating an estimate.', 400, 'EMPTY_ESTIMATE');
    }

    const rawDiscount = Math.max(0, Number(body.discount) || 0);
    const discount = Math.min(subtotal, Math.round(rawDiscount * 100) / 100);
    const rawTax = Math.max(0, Number(body.tax) || 0);
    const tax = Math.round(rawTax * 100) / 100;
    const grandTotal = Math.round(Math.max(0, subtotal - discount + tax) * 100) / 100;

    // Supersede any non-finalized prior estimates for this job card
    await conn.query(
      `UPDATE repair_estimates
       SET approval_status = 'superseded'
       WHERE job_card_id = ? AND approval_status IN ('draft', 'pending_approval', 'clarification_requested')`,
      [row.id]
    );

    const [[revRow]] = await conn.query(
      'SELECT COALESCE(MAX(revision_number), 0) AS max_rev FROM repair_estimates WHERE job_card_id = ?',
      [row.id]
    );
    const revisionNumber = Number(revRow.max_rev || 0) + 1;

    const estimateId = `EST-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const estimateNumber = `${row.job_card_number}-EST-R${revisionNumber}`;
    const sendImmediately = Boolean(body.sendToCustomer);
    const initialApprovalStatus = sendImmediately ? 'pending_approval' : 'draft';

    await conn.query(
      `INSERT INTO repair_estimates
        (id, job_card_id, estimate_number, revision_number, parts_total, labour_total, additional_charges, discount, tax, grand_total, notes, approval_status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        estimateId,
        row.id,
        estimateNumber,
        revisionNumber,
        partsTotal,
        labourTotal,
        additionalCharges,
        discount,
        tax,
        grandTotal,
        body.notes ? String(body.notes).trim().slice(0, 500) : null,
        initialApprovalStatus,
        actorUser.id,
      ]
    );

    for (const part of parts) {
      await conn.query(
        `INSERT INTO repair_estimate_items (id, estimate_id, item_type, description, quantity, unit_price, total_price, product_id)
         VALUES (?, ?, 'part', ?, ?, ?, ?, ?)`,
        [
          `REI-${crypto.randomUUID().slice(0, 12)}`,
          estimateId,
          part.part_name,
          part.quantity,
          part.unit_price,
          part.total_price,
          part.product_id || null,
        ]
      );
    }

    for (const lab of labour) {
      await conn.query(
        `INSERT INTO repair_estimate_items (id, estimate_id, item_type, description, quantity, unit_price, total_price, product_id)
         VALUES (?, ?, 'labour', ?, ?, ?, ?, NULL)`,
        [
          `REI-${crypto.randomUUID().slice(0, 12)}`,
          estimateId,
          lab.labour_description,
          lab.hours,
          lab.rate,
          lab.total_amount,
        ]
      );
    }

    for (const ex of validatedExtras) {
      await conn.query(
        `INSERT INTO repair_estimate_items (id, estimate_id, item_type, description, quantity, unit_price, total_price, product_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          `REI-${crypto.randomUUID().slice(0, 12)}`,
          estimateId,
          ex.itemType,
          ex.description,
          ex.quantity,
          ex.unitPrice,
          ex.totalPrice,
        ]
      );
    }

    if (sendImmediately) {
      await conn.query(
        `UPDATE repair_job_cards SET repair_status = 'estimate_pending', approval_status = 'pending' WHERE id = ?`,
        [row.id]
      );
      if (row.repair_status !== 'estimate_pending') {
        await conn.query(
          `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
           VALUES (?, ?, 'estimate_pending', ?, ?)`,
          [row.id, row.repair_status, actorUser.id, `Estimate ${estimateNumber} sent for customer approval`]
        );
      }

      await createNotification(
        {
          userId: row.customer_id,
          type: 'estimate_approval',
          title: `Repair Estimate Ready (${estimateNumber})`,
          message: `Your workshop estimate totaling BDT ${grandTotal.toLocaleString()} is ready for review on job ${row.job_card_number}.`,
          linkUrl: `/repair-jobs/${row.id}`,
          referenceType: 'repair_estimate',
          referenceId: estimateId,
        },
        conn
      );
    }

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: sendImmediately ? 'REPAIR_ESTIMATE_SENT' : 'REPAIR_ESTIMATE_DRAFTED',
        entityType: 'repair_estimate',
        entityId: estimateId,
        details: { jobCardId: row.id, revisionNumber, grandTotal },
      },
      conn
    );

    await conn.commit();
    return {
      estimateId,
      estimateNumber,
      jobCard: await getJobCardDetail(row.id, actorUser),
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function sendEstimateForApproval(estimateId, actorUser) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[est]] = await conn.query('SELECT * FROM repair_estimates WHERE id = ? OR estimate_number = ? LIMIT 1 FOR UPDATE', [estimateId, estimateId]);
    if (!est) throw new AppError('Repair estimate not found.', 404, 'ESTIMATE_NOT_FOUND');

    const { row, isProvider, isAdmin } = await assertJobCardAccess(est.job_card_id, actorUser, conn, { lock: true });
    if (!isProvider && !isAdmin) throw new AppError('Forbidden.', 403, 'FORBIDDEN');
    if (est.approval_status === 'approved') {
      throw new AppError('Approved estimates do not need to be re-sent.', 400, 'ALREADY_APPROVED');
    }
    if (est.approval_status === 'superseded') {
      throw new AppError('Superseded estimates cannot be sent. Create or send the latest revision.', 400, 'ESTIMATE_SUPERSEDED');
    }

    await conn.query(`UPDATE repair_estimates SET approval_status = 'pending_approval' WHERE id = ?`, [est.id]);
    await conn.query(
      `UPDATE repair_job_cards SET repair_status = 'estimate_pending', approval_status = 'pending' WHERE id = ?`,
      [row.id]
    );
    if (row.repair_status !== 'estimate_pending') {
      await conn.query(
        `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
         VALUES (?, ?, 'estimate_pending', ?, ?)`,
        [row.id, row.repair_status, actorUser.id, `Estimate ${est.estimate_number} dispatched for approval`]
      );
    }

    await createNotification(
      {
        userId: row.customer_id,
        type: 'estimate_approval',
        title: `Approve Estimate ${est.estimate_number}`,
        message: `Estimated total BDT ${Number(est.grand_total).toLocaleString()} awaits your approval before repair work starts.`,
        linkUrl: `/repair-jobs/${row.id}`,
        referenceType: 'repair_estimate',
        referenceId: est.id,
      },
      conn
    );

    await conn.commit();
    return getJobCardDetail(row.id, actorUser);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function respondToEstimate(estimateId, actorUser, body = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[est]] = await conn.query(
      'SELECT * FROM repair_estimates WHERE id = ? OR estimate_number = ? LIMIT 1 FOR UPDATE',
      [estimateId, estimateId]
    );
    if (!est) throw new AppError('Repair estimate not found.', 404, 'ESTIMATE_NOT_FOUND');

    const { row, isCustomer, isAdmin } = await assertJobCardAccess(est.job_card_id, actorUser, conn, { lock: true });
    // Strict safety rule: garage/mechanic cannot self-approve a customer's estimate
    if (!isCustomer && !isAdmin) {
      throw new AppError('Only the vehicle owner customer can approve, reject, or request clarification on an estimate.', 403, 'FORBIDDEN');
    }

    if (est.approval_status !== 'pending_approval') {
      throw new AppError(`Estimate cannot be responded to in '${est.approval_status}' state.`, 400, 'ESTIMATE_NOT_PENDING');
    }

    const rawAction = String(body.decision || body.action || '').trim().toLowerCase();
    let estStatus;
    let jobApprovalStatus;
    if (['approve', 'approved'].includes(rawAction)) {
      estStatus = 'approved';
      jobApprovalStatus = 'approved';
    } else if (['reject', 'rejected'].includes(rawAction)) {
      estStatus = 'rejected';
      jobApprovalStatus = 'rejected';
    } else if (['clarify', 'clarification', 'clarification_requested'].includes(rawAction)) {
      estStatus = 'clarification_requested';
      jobApprovalStatus = 'clarification_requested';
    } else {
      throw new AppError('Decision must be approve, reject, or clarify.', 400, 'VALIDATION_ERROR');
    }

    const note = body.note || body.reason ? String(body.note || body.reason).trim().slice(0, 500) : null;
    if (estStatus !== 'approved' && (!note || note.length < 3)) {
      throw new AppError('Please provide a reason or clarification question.', 400, 'REASON_REQUIRED');
    }

    await conn.query(
      `UPDATE repair_estimates
       SET approval_status = ?,
           customer_response_note = ?,
           customer_approved_at = IF(? = 'approved', NOW(), customer_approved_at)
       WHERE id = ?`,
      [estStatus, note, estStatus, est.id]
    );

    const moveJobToApproved =
      estStatus === 'approved' && ['created', 'inspection', 'diagnosis', 'estimate_pending'].includes(row.repair_status);

    await conn.query(
      `UPDATE repair_job_cards
       SET approval_status = ?,
           repair_status = IF(? = 1, 'approved', repair_status)
       WHERE id = ?`,
      [jobApprovalStatus, moveJobToApproved ? 1 : 0, row.id]
    );

    if (moveJobToApproved) {
      await conn.query(
        `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
         VALUES (?, ?, 'approved', ?, ?)`,
        [row.id, row.repair_status, actorUser.id, `Customer approved estimate ${est.estimate_number}`]
      );
    }

    const notifyTargets = new Set([row.garage_owner_user_id, row.assigned_mechanic_user_id, row.booking_mechanic_user_id].filter(Boolean));
    for (const targetId of notifyTargets) {
      await createNotification(
        {
          userId: targetId,
          type: 'estimate_approval',
          title: `Estimate ${est.estimate_number}: ${estStatus.replace('_', ' ').toUpperCase()}`,
          message:
            estStatus === 'approved'
              ? `Customer approved estimate BDT ${Number(est.grand_total).toLocaleString()} for job ${row.job_card_number}.`
              : `Customer responded (${estStatus.replace('_', ' ')}) on ${est.estimate_number}: "${note}"`,
          linkUrl: `/repair-jobs/${row.id}`,
          referenceType: 'repair_estimate',
          referenceId: est.id,
        },
        conn
      );
    }

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: `ESTIMATE_${estStatus.toUpperCase()}`,
        entityType: 'repair_estimate',
        entityId: est.id,
        details: { jobCardId: row.id, note },
      },
      conn
    );

    await conn.commit();
    return getJobCardDetail(row.id, actorUser);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function getEstimateDetail(estimateId, actorUser) {
  const [[est]] = await pool.query('SELECT * FROM repair_estimates WHERE id = ? OR estimate_number = ? LIMIT 1', [estimateId, estimateId]);
  if (!est) throw new AppError('Repair estimate not found.', 404, 'ESTIMATE_NOT_FOUND');

  await assertJobCardAccess(est.job_card_id, actorUser);
  const [items] = await pool.query('SELECT * FROM repair_estimate_items WHERE estimate_id = ? ORDER BY created_at ASC', [est.id]);
  return { ...est, items };
}
