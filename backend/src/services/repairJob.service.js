import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { parseJsonArray } from '../utils/geo.js';
import { validateUploadedImageContent } from '../utils/fileSecurity.js';
import { repairAttachmentsUploadPath } from '../middleware/upload.middleware.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';
import { assertJobCardAccess } from './repairAuth.helper.js';

const ALLOWED_JOB_TRANSITIONS = {
  created: new Set(['inspection', 'diagnosis', 'cancelled']),
  inspection: new Set(['diagnosis', 'estimate_pending', 'cancelled']),
  diagnosis: new Set(['estimate_pending', 'approved', 'cancelled']),
  estimate_pending: new Set(['approved', 'diagnosis', 'cancelled']),
  approved: new Set(['in_progress', 'cancelled']),
  in_progress: new Set(['quality_check', 'completed', 'cancelled']),
  quality_check: new Set(['completed', 'in_progress']),
  completed: new Set(['invoiced', 'closed']),
  invoiced: new Set(['closed']),
  closed: new Set([]),
  cancelled: new Set([]),
};

const VALID_TASK_STATUSES = new Set(['pending', 'in_progress', 'completed', 'blocked', 'cancelled']);

function mapJobSummary(r) {
  let checklist = [];
  if (r.inspection_checklist_json) {
    try {
      checklist =
        typeof r.inspection_checklist_json === 'string'
          ? JSON.parse(r.inspection_checklist_json)
          : r.inspection_checklist_json;
    } catch {
      checklist = [];
    }
  }

  return {
    id: r.id,
    jobCardNumber: r.job_card_number,
    bookingId: r.booking_id,
    bookingCode: r.booking_code,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerEmail: r.customer_email,
    customerPhone: r.customer_phone,
    vehicleId: r.vehicle_id,
    vehicleSummary: r.vehicle_brand
      ? `${r.vehicle_brand} ${r.vehicle_model}${r.vehicle_year ? ` (${r.vehicle_year})` : ''}`
      : undefined,
    vehicleRegNo: r.vehicle_reg_no || undefined,
    garageId: r.garage_id,
    garageName: r.garage_name,
    garageCity: r.garage_city,
    garageArea: r.garage_area,
    garagePhone: r.garage_phone,
    assignedMechanicId: r.assigned_mechanic_id,
    assignedMechanicName: r.assigned_mechanic_name || undefined,
    customerReportedProblem: r.customer_reported_problem,
    diagnosis: r.diagnosis || '',
    inspectionNotes: r.inspection_notes || '',
    inspectionChecklist: Array.isArray(checklist) ? checklist : [],
    repairRecommendations: r.repair_recommendations || '',
    diagnosticFeeAuthorized: Boolean(r.diagnostic_fee_authorized),
    estimatedStartDate: r.estimated_start_date,
    estimatedCompletionDate: r.estimated_completion_date,
    actualStartDate: r.actual_start_date,
    actualCompletionDate: r.actual_completion_date,
    repairStatus: r.repair_status,
    approvalStatus: r.approval_status,
    cancellationReason: r.cancellation_reason || null,
    closedAt: r.closed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function createJobCardFromBooking(bookingId, actorUser, body = {}, ipAddress = null) {
  if (!['garage_owner', 'mechanic', 'admin', 'super_admin'].includes(actorUser.role)) {
    throw new AppError('Only authorized garage owners, assigned mechanics, or admins can create job cards.', 403, 'FORBIDDEN');
  }

  const conn = await pool.getConnection();
  let newJobId;
  let jobCardNumber;
  let customerId;

  try {
    await conn.beginTransaction();

    const [[booking]] = await conn.query(
      `SELECT sb.*, g.owner_user_id AS garage_owner_user_id, bm.user_id AS direct_mech_user_id,
              am.user_id AS assigned_mech_user_id
       FROM service_bookings sb
       LEFT JOIN garages g ON g.id = sb.garage_id
       LEFT JOIN mechanics bm ON bm.id = sb.mechanic_id
       LEFT JOIN mechanics am ON am.id = sb.assigned_mechanic_id
       WHERE sb.id = ? OR sb.booking_code = ?
       LIMIT 1 FOR UPDATE`,
      [bookingId, bookingId]
    );
    if (!booking) throw new AppError('Service booking not found.', 404, 'BOOKING_NOT_FOUND');

    const isAdmin = ['admin', 'super_admin'].includes(actorUser.role);
    const isGarageOwner = booking.garage_owner_user_id === actorUser.id;
    const isBookingMech =
      booking.direct_mech_user_id === actorUser.id || booking.assigned_mech_user_id === actorUser.id;

    if (!isAdmin && !isGarageOwner && !isBookingMech) {
      throw new AppError('You are not authorized to open a job card for this booking.', 403, 'FORBIDDEN');
    }

    if (!['accepted', 'confirmed', 'in_progress', 'completed'].includes(booking.status)) {
      throw new AppError(
        `Booking must be accepted or confirmed before creating a repair job card (current status: ${booking.status}).`,
        400,
        'BOOKING_NOT_ACCEPTED'
      );
    }

    const [[existingJob]] = await conn.query(
      'SELECT id, job_card_number FROM repair_job_cards WHERE booking_id = ? LIMIT 1',
      [booking.id]
    );
    if (existingJob) {
      throw new AppError(
        `A repair job card (${existingJob.job_card_number}) already exists for this booking.`,
        409,
        'DUPLICATE_JOB_CARD'
      );
    }

    // Resolve optional assigned mechanic (must belong to garage if booking belongs to a garage)
    let assignedMechanicId = body.assignedMechanicId || booking.assigned_mechanic_id || booking.mechanic_id || null;
    if (body.assignedMechanicId && booking.garage_id) {
      const [[mem]] = await conn.query(
        `SELECT mechanic_id FROM garage_mechanic_memberships
         WHERE garage_id = ? AND mechanic_id = ? AND status = 'active' LIMIT 1`,
        [booking.garage_id, body.assignedMechanicId]
      );
      if (!mem) {
        throw new AppError('Assigned mechanic must be an active member of this garage.', 400, 'INVALID_MECHANIC_ASSIGNMENT');
      }
      assignedMechanicId = mem.mechanic_id;
    }

    newJobId = `JOB-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    jobCardNumber = `PB-JC-${Date.now().toString().slice(-5)}${crypto.randomInt(10, 99)}`;
    customerId = booking.customer_user_id;

    await conn.query(
      `INSERT INTO repair_job_cards
        (id, job_card_number, booking_id, customer_id, vehicle_id, garage_id, assigned_mechanic_id,
         customer_reported_problem, inspection_notes, estimated_start_date, estimated_completion_date,
         diagnostic_fee_authorized, repair_status, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'created', 'not_requested')`,
      [
        newJobId,
        jobCardNumber,
        booking.id,
        booking.customer_user_id,
        booking.customer_vehicle_id || null,
        booking.garage_id || null,
        assignedMechanicId,
        booking.problem_description,
        body.inspectionNotes ? String(body.inspectionNotes).trim() : null,
        body.estimatedStartDate || null,
        body.estimatedCompletionDate || null,
        body.diagnosticFeeAuthorized ? 1 : 0,
      ]
    );

    // Sync assigned mechanic onto booking too when supplied
    if (assignedMechanicId && assignedMechanicId !== booking.assigned_mechanic_id) {
      await conn.query('UPDATE service_bookings SET assigned_mechanic_id = ? WHERE id = ?', [
        assignedMechanicId,
        booking.id,
      ]);
    }

    await conn.query(
      `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
       VALUES (?, NULL, 'created', ?, ?)`,
      [newJobId, actorUser.id, `Digital job card ${jobCardNumber} opened from booking #${booking.booking_code}.`]
    );

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: 'REPAIR_JOB_CARD_CREATED',
        entityType: 'repair_job_card',
        entityId: newJobId,
        ipAddress,
        details: { jobCardNumber, bookingId: booking.id, assignedMechanicId },
      },
      conn
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError('A repair job card already exists for this booking.', 409, 'DUPLICATE_JOB_CARD');
    }
    throw err;
  } finally {
    conn.release();
  }

  await createNotification({
    userId: customerId,
    type: 'repair_update',
    title: `Repair Job Card Created (${jobCardNumber})`,
    message: `Your vehicle intake job card ${jobCardNumber} has been created cleanly. Follow inspection, diagnosis & estimates live.`,
    linkUrl: `/repair-jobs/${newJobId}`,
    referenceType: 'repair_job_card',
    referenceId: newJobId,
  });

  return getJobCardDetail(newJobId, actorUser);
}

export async function listJobCardsForActor(actorUser, { status = '' } = {}) {
  const where = ['1=1'];
  const params = [];

  if (actorUser.role === 'customer') {
    where.push('rjc.customer_id = ?');
    params.push(actorUser.id);
  } else if (actorUser.role === 'garage_owner') {
    where.push('g.owner_user_id = ?');
    params.push(actorUser.id);
  } else if (actorUser.role === 'mechanic') {
    where.push('(am.user_id = ? OR bm.user_id = ?)');
    params.push(actorUser.id, actorUser.id);
  } else if (!['admin', 'super_admin'].includes(actorUser.role)) {
    throw new AppError('Forbidden role for repair job cards.', 403, 'FORBIDDEN');
  }

  if (status) {
    where.push('rjc.repair_status = ?');
    params.push(status);
  }

  const [rows] = await pool.query(
    `SELECT rjc.*,
            sb.booking_code, sb.vehicle_brand, sb.vehicle_model, sb.vehicle_year, sb.vehicle_reg_no,
            cu.name AS customer_name, cu.email AS customer_email, cu.phone AS customer_phone,
            g.name AS garage_name, g.city AS garage_city, g.area AS garage_area, g.contact_phone AS garage_phone,
            am.full_name AS assigned_mechanic_name
     FROM repair_job_cards rjc
     INNER JOIN service_bookings sb ON sb.id = rjc.booking_id
     INNER JOIN users cu ON cu.id = rjc.customer_id
     LEFT JOIN garages g ON g.id = rjc.garage_id
     LEFT JOIN mechanics am ON am.id = rjc.assigned_mechanic_id
     LEFT JOIN mechanics bm ON bm.id = sb.mechanic_id
     WHERE ${where.join(' AND ')}
     ORDER BY rjc.created_at DESC`,
    params
  );

  return rows.map(mapJobSummary);
}

export async function getJobCardDetail(jobCardId, actorUser) {
  const { row, isProvider, isCustomer, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);

  const [[extraMeta]] = await pool.query(
    `SELECT sb.booking_code, sb.vehicle_type, sb.vehicle_brand, sb.vehicle_model, sb.vehicle_year, sb.vehicle_reg_no
     FROM service_bookings sb WHERE sb.id = ? LIMIT 1`,
    [row.booking_id]
  );

  const [tasks] = await pool.query(
    `SELECT rjt.*, m.full_name AS assigned_mechanic_name
     FROM repair_job_tasks rjt
     LEFT JOIN mechanics m ON m.id = rjt.assigned_mechanic_id
     WHERE rjt.job_card_id = ? ORDER BY rjt.created_at ASC`,
    [row.id]
  );

  const [parts] = await pool.query(
    `SELECT rjp.*, p.part_number, p.specifications_json, o.status AS marketplace_order_status
     FROM repair_job_parts rjp
     LEFT JOIN products p ON p.id = rjp.product_id
     LEFT JOIN orders o ON o.id = rjp.marketplace_order_id
     WHERE rjp.job_card_id = ? ORDER BY rjp.created_at ASC`,
    [row.id]
  );

  const [labourCharges] = await pool.query(
    `SELECT rlc.*, m.full_name AS mechanic_name
     FROM repair_labour_charges rlc
     LEFT JOIN mechanics m ON m.id = rlc.mechanic_id
     WHERE rlc.job_card_id = ? ORDER BY rlc.created_at ASC`,
    [row.id]
  );

  const [estimates] = await pool.query(
    'SELECT * FROM repair_estimates WHERE job_card_id = ? ORDER BY revision_number DESC',
    [row.id]
  );
  const estimateItemsMap = new Map();
  if (estimates.length > 0) {
    const estIds = estimates.map((e) => e.id);
    const ph = estIds.map(() => '?').join(',');
    const [estItems] = await pool.query(
      `SELECT * FROM repair_estimate_items WHERE estimate_id IN (${ph}) ORDER BY created_at ASC`,
      estIds
    );
    for (const it of estItems) {
      if (!estimateItemsMap.has(it.estimate_id)) estimateItemsMap.set(it.estimate_id, []);
      estimateItemsMap.get(it.estimate_id).push({
        id: it.id,
        itemType: it.item_type,
        description: it.description,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unit_price),
        totalPrice: Number(it.total_price),
        productId: it.product_id,
      });
    }
  }

  const [[invoice]] = await pool.query('SELECT * FROM repair_invoices WHERE job_card_id = ? LIMIT 1', [row.id]);
  let invoicePayload = null;
  if (invoice) {
    const [invItems] = await pool.query(
      'SELECT * FROM repair_invoice_items WHERE invoice_id = ? ORDER BY created_at ASC',
      [invoice.id]
    );
    const [payments] = await pool.query(
      'SELECT id, amount, payment_method, provider_mode, transaction_reference, account_masked, payment_status, paid_at, created_at FROM repair_payments WHERE invoice_id = ? ORDER BY created_at DESC',
      [invoice.id]
    );
    invoicePayload = {
      id: invoice.id,
      invoiceNumber: invoice.invoice_number,
      subtotal: Number(invoice.subtotal),
      discount: Number(invoice.discount),
      tax: Number(invoice.tax),
      totalAmount: Number(invoice.total_amount),
      amountPaid: Number(invoice.amount_paid),
      amountDue: Number(invoice.amount_due),
      paymentStatus: invoice.payment_status,
      invoiceStatus: invoice.invoice_status,
      notes: invoice.notes,
      issuedAt: invoice.issued_at,
      dueDate: invoice.due_date,
      pdfUrl: `/api/v1/repair-invoices/${invoice.id}/pdf`,
      items: invItems.map((it) => ({
        id: it.id,
        itemType: it.item_type,
        description: it.description,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unit_price),
        totalPrice: Number(it.total_price),
        referenceId: it.reference_id,
      })),
      payments: payments.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        paymentMethod: p.payment_method,
        providerMode: p.provider_mode,
        transactionReference: p.transaction_reference,
        accountMasked: p.account_masked,
        paymentStatus: p.payment_status,
        paidAt: p.paid_at,
        createdAt: p.created_at,
      })),
    };
  }

  const [warranties] = await pool.query(
    'SELECT * FROM repair_warranties WHERE job_card_id = ? ORDER BY created_at DESC',
    [row.id]
  );

  const [attachments] = await pool.query(
    `SELECT ra.id, ra.file_type, ra.file_mime, ra.description, ra.created_at, u.name AS uploaded_by_name
     FROM repair_attachments ra
     LEFT JOIN users u ON u.id = ra.uploaded_by
     WHERE ra.job_card_id = ? ORDER BY ra.created_at DESC`,
    [row.id]
  );

  const [statusHistory] = await pool.query(
    `SELECT rjsh.*, u.name AS actor_name, u.role AS actor_role
     FROM repair_job_status_history rjsh
     LEFT JOIN users u ON u.id = rjsh.changed_by
     WHERE rjsh.job_card_id = ? ORDER BY rjsh.created_at ASC, rjsh.id ASC`,
    [row.id]
  );

  return {
    permissions: { isProvider, isCustomer, isAdmin },
    jobCard: mapJobSummary({ ...row, ...(extraMeta || {}) }),
    tasks: tasks.map((t) => ({
      id: t.id,
      taskTitle: t.task_title,
      taskDescription: t.task_description,
      assignedMechanicId: t.assigned_mechanic_id,
      assignedMechanicName: t.assigned_mechanic_name || undefined,
      taskStatus: t.task_status,
      taskNotes: t.task_notes,
      startedAt: t.started_at,
      completedAt: t.completed_at,
      createdAt: t.created_at,
    })),
    parts: parts.map((p) => ({
      id: p.id,
      productId: p.product_id,
      partNumber: p.part_number,
      partName: p.part_name,
      quantity: Number(p.quantity),
      unitPrice: Number(p.unit_price),
      totalPrice: Number(p.total_price),
      sourceType: p.source_type,
      arrivalStatus: p.arrival_status,
      marketplaceOrderId: p.marketplace_order_id,
      marketplaceOrderItemId: p.marketplace_order_item_id,
      marketplaceOrderStatus: p.marketplace_order_status,
      warrantyId: p.warranty_id,
      createdAt: p.created_at,
    })),
    labourCharges: labourCharges.map((l) => ({
      id: l.id,
      mechanicId: l.mechanic_id,
      mechanicName: l.mechanic_name,
      labourDescription: l.labour_description,
      hours: Number(l.hours),
      rate: Number(l.rate),
      totalAmount: Number(l.total_amount),
    })),
    estimates: estimates.map((e) => ({
      id: e.id,
      estimateNumber: e.estimate_number,
      revisionNumber: Number(e.revision_number),
      partsTotal: Number(e.parts_total),
      labourTotal: Number(e.labour_total),
      additionalCharges: Number(e.additional_charges),
      discount: Number(e.discount),
      tax: Number(e.tax),
      grandTotal: Number(e.grand_total),
      notes: e.notes,
      approvalStatus: e.approval_status,
      customerResponseNote: e.customer_response_note,
      customerApprovedAt: e.customer_approved_at,
      createdAt: e.created_at,
      items: estimateItemsMap.get(e.id) || [],
    })),
    invoice: invoicePayload,
    warranties: warranties.map((w) => ({
      id: w.id,
      warrantyType: w.warranty_type,
      warrantyDescription: w.warranty_description,
      productId: w.product_id,
      startDate: w.start_date,
      endDate: w.end_date,
      warrantyStatus: w.warranty_status,
      terms: w.terms,
    })),
    attachments: attachments.map((a) => ({
      id: a.id,
      fileType: a.file_type,
      fileMime: a.file_mime,
      description: a.description,
      uploadedByName: a.uploaded_by_name,
      createdAt: a.created_at,
      viewPath: `/api/v1/repair-jobs/attachments/${a.id}/file`,
    })),
    statusHistory: statusHistory.map((h) => ({
      id: h.id,
      oldStatus: h.old_status,
      newStatus: h.new_status,
      actorName: h.actor_name,
      actorRole: h.actor_role,
      note: h.note,
      createdAt: h.created_at,
    })),
  };
}

export async function updateDiagnosisAndInspection(jobCardId, actorUser, body = {}, ipAddress = null) {
  const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isAdmin) {
    throw new AppError('Only the assigned garage owner or mechanic can update diagnosis & inspection notes.', 403, 'FORBIDDEN');
  }

  const checklist = Array.isArray(body.inspectionChecklist) ? body.inspectionChecklist : null;
  await pool.query(
    `UPDATE repair_job_cards
     SET diagnosis = ?,
         inspection_notes = ?,
         inspection_checklist_json = COALESCE(?, inspection_checklist_json),
         repair_recommendations = ?,
         diagnostic_fee_authorized = COALESCE(?, diagnostic_fee_authorized),
         estimated_start_date = COALESCE(?, estimated_start_date),
         estimated_completion_date = COALESCE(?, estimated_completion_date),
         repair_status = CASE WHEN repair_status IN ('created', 'inspection') AND ? IS NOT NULL THEN 'diagnosis' ELSE repair_status END
     WHERE id = ?`,
    [
      body.diagnosis !== undefined ? String(body.diagnosis || '').trim() || null : row.diagnosis,
      body.inspectionNotes !== undefined ? String(body.inspectionNotes || '').trim() || null : row.inspection_notes,
      checklist ? JSON.stringify(checklist) : null,
      body.repairRecommendations !== undefined
        ? String(body.repairRecommendations || '').trim() || null
        : row.repair_recommendations,
      body.diagnosticFeeAuthorized !== undefined ? (body.diagnosticFeeAuthorized ? 1 : 0) : null,
      body.estimatedStartDate || null,
      body.estimatedCompletionDate || null,
      body.diagnosis ? 'yes' : null,
      row.id,
    ]
  );

  if (row.repair_status !== 'diagnosis' && body.diagnosis) {
    await pool.query(
      `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
       VALUES (?, ?, 'diagnosis', ?, 'Vehicle diagnosis & inspection findings recorded.')`,
      [row.id, row.repair_status, actorUser.id]
    );
  }

  await logAuditAction({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'REPAIR_DIAGNOSIS_UPDATED',
    entityType: 'repair_job_card',
    entityId: row.id,
    ipAddress,
  });

  await createNotification({
    userId: row.customer_id,
    type: 'repair_update',
    title: `Diagnosis Updated (${row.job_card_number})`,
    message: 'Your mechanic recorded new inspection findings and repair recommendations.',
    linkUrl: `/repair-jobs/${row.id}`,
    referenceType: 'repair_job_card',
    referenceId: row.id,
  });

  return getJobCardDetail(row.id, actorUser);
}

export async function transitionJobCardStatus(jobCardId, actorUser, body = {}, ipAddress = null) {
  const nextStatus = String(body.status || '').trim();
  const note = body.note ? String(body.note).trim().slice(0, 350) : '';

  const conn = await pool.getConnection();
  let customerNotifyId = null;
  let garageNotifyId = null;
  let mechNotifyUserId = null;
  let jobCardNum = '';
  let resolvedId = null;

  try {
    await conn.beginTransaction();
    const { row, isCustomer, isGarageOwner, isProvider, isAdmin } = await assertJobCardAccess(
      jobCardId,
      actorUser,
      conn,
      { lock: true }
    );
    resolvedId = row.id;
    jobCardNum = row.job_card_number;
    customerNotifyId = row.customer_id;
    garageNotifyId = row.garage_owner_user_id;

    // Optional mechanic assignment by garage owner
    let nextMechId = row.assigned_mechanic_id;
    if (body.assignedMechanicId !== undefined) {
      if (!isGarageOwner && !isAdmin) {
        throw new AppError('Only the garage owner or admin can assign/reassign mechanics.', 403, 'FORBIDDEN');
      }
      if (body.assignedMechanicId) {
        const [[mem]] = await conn.query(
          `SELECT m.id, m.user_id FROM garage_mechanic_memberships gmm
           INNER JOIN mechanics m ON m.id = gmm.mechanic_id
           WHERE gmm.garage_id = ? AND gmm.mechanic_id = ? AND gmm.status = 'active' LIMIT 1`,
          [row.garage_id, body.assignedMechanicId]
        );
        if (!mem) {
          throw new AppError('Assigned mechanic must belong to this garage team.', 400, 'INVALID_MECHANIC_ASSIGNMENT');
        }
        nextMechId = mem.id;
        mechNotifyUserId = mem.user_id;
      } else {
        nextMechId = null;
      }
    }

    if (nextStatus && nextStatus !== row.repair_status) {
      const allowed = ALLOWED_JOB_TRANSITIONS[row.repair_status];
      if (!allowed || !allowed.has(nextStatus)) {
        throw new AppError(
          `Invalid repair workflow transition from "${row.repair_status}" to "${nextStatus}".`,
          400,
          'INVALID_STATUS_TRANSITION'
        );
      }

      if (isCustomer && !isAdmin) {
        if (nextStatus !== 'cancelled') {
          throw new AppError('Customers cannot directly advance workshop repair stages.', 403, 'FORBIDDEN');
        }
        if (['in_progress', 'quality_check', 'completed', 'invoiced', 'closed'].includes(row.repair_status)) {
          throw new AppError(
            'Cannot cancel directly once active repair work is underway; contact the garage or admin.',
            400,
            'CANCELLATION_WINDOW_PASSED'
          );
        }
      } else if (!isProvider && !isAdmin) {
        throw new AppError('Unauthorized workflow transition.', 403, 'FORBIDDEN');
      }

      // Enforce customer estimate approval before chargeable repair work starts
      if (nextStatus === 'in_progress' && row.approval_status !== 'approved' && !row.diagnostic_fee_authorized) {
        throw new AppError(
          'Customer must approve the repair estimate before starting chargeable repair work.',
          400,
          'ESTIMATE_APPROVAL_REQUIRED'
        );
      }
    }

    const effectiveStatus = nextStatus || row.repair_status;

    await conn.query(
      `UPDATE repair_job_cards
       SET repair_status = ?,
           assigned_mechanic_id = ?,
           actual_start_date = CASE WHEN ? = 'in_progress' AND actual_start_date IS NULL THEN NOW() ELSE actual_start_date END,
           actual_completion_date = CASE WHEN ? = 'completed' AND actual_completion_date IS NULL THEN NOW() ELSE actual_completion_date END,
           closed_at = CASE WHEN ? = 'closed' AND closed_at IS NULL THEN NOW() ELSE closed_at END,
           cancellation_reason = CASE WHEN ? = 'cancelled' THEN ? ELSE cancellation_reason END
       WHERE id = ?`,
      [
        effectiveStatus,
        nextMechId,
        effectiveStatus,
        effectiveStatus,
        effectiveStatus,
        effectiveStatus,
        String(body.cancellationReason || note || 'Cancelled').slice(0, 300),
        row.id,
      ]
    );

    if (effectiveStatus !== row.repair_status || body.assignedMechanicId !== undefined) {
      await conn.query(
        `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
         VALUES (?, ?, ?, ?, ?)`,
        [
          row.id,
          row.repair_status,
          effectiveStatus,
          actorUser.id,
          note || `Repair status changed to ${effectiveStatus}.`,
        ]
      );
    }

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: `REPAIR_JOB_${effectiveStatus.toUpperCase()}`,
        entityType: 'repair_job_card',
        entityId: row.id,
        ipAddress,
        details: { oldStatus: row.repair_status, newStatus: effectiveStatus, assignedMechanicId: nextMechId },
      },
      conn
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  if (customerNotifyId && customerNotifyId !== actorUser.id && nextStatus) {
    await createNotification({
      userId: customerNotifyId,
      type: 'repair_update',
      title: `Job ${jobCardNum}: ${nextStatus.replace(/_/g, ' ')}`,
      message: note || `Your repair job card ${jobCardNum} moved to stage "${nextStatus.replace(/_/g, ' ')}".`,
      linkUrl: `/repair-jobs/${resolvedId}`,
      referenceType: 'repair_job_card',
      referenceId: resolvedId,
    });
  }
  if (garageNotifyId && garageNotifyId !== actorUser.id && nextStatus) {
    await createNotification({
      userId: garageNotifyId,
      type: 'repair_update',
      title: `Job ${jobCardNum} Updated (${nextStatus})`,
      message: note || `Status changed to ${nextStatus.replace(/_/g, ' ')}.`,
      linkUrl: `/repair-jobs/${resolvedId}`,
      referenceType: 'repair_job_card',
      referenceId: resolvedId,
    });
  }
  if (mechNotifyUserId && mechNotifyUserId !== actorUser.id) {
    await createNotification({
      userId: mechNotifyUserId,
      type: 'repair_update',
      title: `Assigned Repair Job ${jobCardNum}`,
      message: `You were assigned to repair job card ${jobCardNum}.`,
      linkUrl: `/repair-jobs/${resolvedId}`,
      referenceType: 'repair_job_card',
      referenceId: resolvedId,
    });
  }

  return getJobCardDetail(resolvedId, actorUser);
}

export async function addOrUpdateJobTask(jobCardId, taskId = null, actorUser, body = {}) {
  const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isAdmin) {
    throw new AppError('Only authorized garage owners or assigned mechanics can manage repair tasks.', 403, 'FORBIDDEN');
  }

  const taskStatus = body.taskStatus || 'pending';
  if (!VALID_TASK_STATUSES.has(taskStatus)) {
    throw new AppError('Invalid repair task status.', 400, 'VALIDATION_ERROR');
  }

  if (!taskId) {
    const title = String(body.taskTitle || '').trim();
    if (title.length < 3) throw new AppError('Task title must be at least 3 characters.', 400, 'VALIDATION_ERROR');
    const id = `RJT-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    await pool.query(
      `INSERT INTO repair_job_tasks
        (id, job_card_id, task_title, task_description, assigned_mechanic_id, task_status, task_notes, started_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        row.id,
        title,
        body.taskDescription ? String(body.taskDescription).trim() : null,
        body.assignedMechanicId || row.assigned_mechanic_id || null,
        taskStatus,
        body.taskNotes ? String(body.taskNotes).trim() : null,
        taskStatus === 'in_progress' ? new Date() : null,
        taskStatus === 'completed' ? new Date() : null,
      ]
    );
  } else {
    const [[existing]] = await pool.query(
      'SELECT * FROM repair_job_tasks WHERE id = ? AND job_card_id = ? LIMIT 1',
      [taskId, row.id]
    );
    if (!existing) throw new AppError('Repair task not found.', 404, 'TASK_NOT_FOUND');

    await pool.query(
      `UPDATE repair_job_tasks
       SET task_title = ?,
           task_description = ?,
           assigned_mechanic_id = ?,
           task_status = ?,
           task_notes = ?,
           started_at = CASE WHEN ? = 'in_progress' AND started_at IS NULL THEN NOW() ELSE started_at END,
           completed_at = CASE WHEN ? = 'completed' AND completed_at IS NULL THEN NOW() ELSE completed_at END
       WHERE id = ? AND job_card_id = ?`,
      [
        body.taskTitle ? String(body.taskTitle).trim() : existing.task_title,
        body.taskDescription !== undefined ? String(body.taskDescription || '').trim() || null : existing.task_description,
        body.assignedMechanicId !== undefined ? body.assignedMechanicId || null : existing.assigned_mechanic_id,
        taskStatus,
        body.taskNotes !== undefined ? String(body.taskNotes || '').trim() || null : existing.task_notes,
        taskStatus,
        taskStatus,
        taskId,
        row.id,
      ]
    );
  }

  return getJobCardDetail(row.id, actorUser);
}

export async function deleteJobTask(jobCardId, taskId, actorUser) {
  const { row, isGarageOwner, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isGarageOwner && !isAdmin) {
    throw new AppError('Only the garage owner or admin can remove repair tasks.', 403, 'FORBIDDEN');
  }
  const [res] = await pool.query('DELETE FROM repair_job_tasks WHERE id = ? AND job_card_id = ?', [
    taskId,
    row.id,
  ]);
  if (res.affectedRows === 0) throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');
  return getJobCardDetail(row.id, actorUser);
}

export async function addRepairAttachment(jobCardId, actorUser, body = {}, file) {
  const { row, isProvider, isCustomer, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isCustomer && !isAdmin) {
    if (file?.path) await fs.unlink(file.path).catch(() => {});
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }
  if (!file) throw new AppError('Please attach an image or PDF file.', 400, 'FILE_REQUIRED');

  const sig = await validateUploadedImageContent(file, { allowGif: false, allowPdf: true, maxBytes: 5 * 1024 * 1024 });
  const allowedTypes = new Set(['before_repair', 'inspection', 'after_repair', 'diagnostic_report', 'other']);
  const fileType = allowedTypes.has(body.fileType) ? body.fileType : 'inspection';
  const id = `RA-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

  await pool.query(
    `INSERT INTO repair_attachments (id, job_card_id, uploaded_by, file_path, file_type, file_mime, description)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      row.id,
      actorUser.id,
      file.filename,
      fileType,
      sig?.mime || file.mimetype,
      body.description ? String(body.description).trim().slice(0, 300) : null,
    ]
  );

  return getJobCardDetail(row.id, actorUser);
}

export async function getAuthorizedAttachmentStreamInfo(attachmentId, actorUser) {
  const [[att]] = await pool.query('SELECT * FROM repair_attachments WHERE id = ? LIMIT 1', [attachmentId]);
  if (!att) throw new AppError('Attachment not found.', 404, 'ATTACHMENT_NOT_FOUND');

  await assertJobCardAccess(att.job_card_id, actorUser);
  const safeFile = path.basename(att.file_path);
  const fullPath = path.resolve(repairAttachmentsUploadPath, safeFile);
  if (!fullPath.startsWith(path.resolve(repairAttachmentsUploadPath) + path.sep)) {
    throw new AppError('Invalid attachment storage path.', 400, 'INVALID_PATH');
  }

  return { fullPath, mime: att.file_mime || 'application/octet-stream' };
}
