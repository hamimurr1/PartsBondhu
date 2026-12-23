import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { createNotification } from './notification.service.js';
import { logAuditAction } from './audit.service.js';
import { assertJobCardAccess } from './repairAuth.helper.js';
import { generateRepairInvoicePdfBuffer } from '../utils/pdfInvoice.js';

const FORBIDDEN_SECRET_FIELDS = new Set(['pin', 'otp', 'cvv', 'cardpin', 'mpin', 'securitycode', 'atmpin']);

function assertNoForbiddenPaymentSecrets(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_SECRET_FIELDS.has(key.toLowerCase())) {
      throw new AppError(`Sensitive field '${key}' is strictly prohibited and must never be sent or stored.`, 400, 'FORBIDDEN_PAYMENT_FIELD');
    }
  }
}

function maskAccountNumber(raw) {
  const digits = String(raw || '').replace(/\s+/g, '');
  if (!digits) return null;
  if (digits.length <= 4) return `****${digits}`;
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
}

async function resolveInvoiceAndAssertAccess(invoiceIdOrNumber, actorUser, conn = pool, { lock = false } = {}) {
  const lockSql = lock ? 'FOR UPDATE' : '';
  const [[inv]] = await conn.query(
    `SELECT * FROM repair_invoices
     WHERE id = ? OR invoice_number = ? OR job_card_id = ?
     LIMIT 1 ${lockSql}`,
    [invoiceIdOrNumber, invoiceIdOrNumber, invoiceIdOrNumber]
  );
  if (!inv) {
    throw new AppError('Repair invoice not found.', 404, 'INVOICE_NOT_FOUND');
  }
  const access = await assertJobCardAccess(inv.job_card_id, actorUser, conn, { lock });
  return { invoice: inv, ...access };
}

export async function generateRepairInvoice(jobCardId, actorUser, body = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser, conn, { lock: true });
    if (!isProvider && !isAdmin) {
      throw new AppError('Only authorized garage owners, assigned mechanics, or admins can generate repair invoices.', 403, 'FORBIDDEN');
    }
    if (row.repair_status === 'cancelled') {
      throw new AppError('Cannot generate an invoice for a cancelled repair job.', 400, 'INVALID_JOB_STATUS');
    }

    const [[existing]] = await conn.query('SELECT id, invoice_number FROM repair_invoices WHERE job_card_id = ? LIMIT 1', [row.id]);
    if (existing) {
      throw new AppError(`Invoice ${existing.invoice_number} has already been generated for this job card.`, 409, 'INVOICE_ALREADY_EXISTS');
    }

    const allowedStages = new Set(['approved', 'in_progress', 'quality_check', 'completed']);
    if (!allowedStages.has(row.repair_status) && !row.diagnostic_fee_authorized) {
      throw new AppError('Complete or inspect repair job (or authorize diagnostic fee) before invoicing.', 400, 'INVALID_INVOICE_STAGE');
    }

    const [parts] = await conn.query('SELECT * FROM repair_job_parts WHERE job_card_id = ? ORDER BY created_at ASC', [row.id]);
    const [labour] = await conn.query('SELECT * FROM repair_labour_charges WHERE job_card_id = ? ORDER BY created_at ASC', [row.id]);
    const [[latestEst]] = await conn.query(
      `SELECT * FROM repair_estimates
       WHERE job_card_id = ? AND approval_status != 'superseded'
       ORDER BY FIELD(approval_status, 'approved', 'pending_approval', 'draft', 'clarification_requested', 'rejected'), revision_number DESC
       LIMIT 1`,
      [row.id]
    );

    const extraFees = latestEst
      ? (await conn.query(
          `SELECT * FROM repair_estimate_items WHERE estimate_id = ? AND item_type IN ('diagnostic', 'additional_fee')`,
          [latestEst.id]
        ))[0]
      : [];

    const lineItems = [];
    let subtotal = 0;

    for (const p of parts) {
      const total = Math.round(Number(p.total_price || 0) * 100) / 100;
      subtotal += total;
      lineItems.push({
        itemType: 'part',
        description: `${p.part_name} (${p.source_type.replace('_', ' ')})`,
        quantity: p.quantity,
        unitPrice: Number(p.unit_price || 0),
        totalPrice: total,
        referenceId: p.id,
      });
    }

    for (const l of labour) {
      const total = Math.round(Number(l.total_amount || 0) * 100) / 100;
      subtotal += total;
      lineItems.push({
        itemType: 'labour',
        description: l.labour_description,
        quantity: l.hours,
        unitPrice: Number(l.rate || 0),
        totalPrice: total,
        referenceId: l.id,
      });
    }

    for (const ex of extraFees) {
      const total = Math.round(Number(ex.total_price || 0) * 100) / 100;
      subtotal += total;
      lineItems.push({
        itemType: ex.item_type,
        description: ex.description,
        quantity: ex.quantity,
        unitPrice: Number(ex.unit_price || 0),
        totalPrice: total,
        referenceId: ex.id,
      });
    }

    if (lineItems.length === 0 && Number(body.diagnosticFee) > 0) {
      const fee = Math.round(Number(body.diagnosticFee) * 100) / 100;
      subtotal += fee;
      lineItems.push({
        itemType: 'diagnostic',
        description: 'Workshop Inspection & Diagnostic Fee',
        quantity: 1,
        unitPrice: fee,
        totalPrice: fee,
        referenceId: null,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    if (subtotal <= 0) {
      throw new AppError('Invoice subtotal must be greater than zero.', 400, 'EMPTY_INVOICE');
    }

    const discountInput = body.discount !== undefined ? Number(body.discount) : Number(latestEst?.discount || 0);
    const discount = Math.min(subtotal, Math.max(0, Math.round((Number.isFinite(discountInput) ? discountInput : 0) * 100) / 100));
    const taxInput = body.tax !== undefined ? Number(body.tax) : Number(latestEst?.tax || 0);
    const tax = Math.max(0, Math.round((Number.isFinite(taxInput) ? taxInput : 0) * 100) / 100);
    const totalAmount = Math.round(Math.max(0, subtotal - discount + tax) * 100) / 100;

    const invoiceId = `RINV-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const invoiceNumber = `PB-RINV-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const dueDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    await conn.query(
      `INSERT INTO repair_invoices
        (id, job_card_id, invoice_number, customer_id, garage_id, subtotal, discount, tax, total_amount, amount_paid, amount_due, payment_status, invoice_status, notes, issued_at, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 'unpaid', 'issued', ?, NOW(), ?)`,
      [
        invoiceId,
        row.id,
        invoiceNumber,
        row.customer_id,
        row.garage_id || null,
        subtotal,
        discount,
        tax,
        totalAmount,
        totalAmount,
        body.notes ? String(body.notes).trim().slice(0, 500) : null,
        dueDate,
      ]
    );

    for (const li of lineItems) {
      await conn.query(
        `INSERT INTO repair_invoice_items (id, invoice_id, item_type, description, quantity, unit_price, total_price, reference_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [`RII-${crypto.randomUUID().slice(0, 12)}`, invoiceId, li.itemType, li.description, li.quantity, li.unitPrice, li.totalPrice, li.referenceId]
      );
    }

    if (row.repair_status !== 'invoiced' && row.repair_status !== 'closed') {
      await conn.query(
        `UPDATE repair_job_cards SET repair_status = 'invoiced', actual_completion_date = COALESCE(actual_completion_date, NOW()) WHERE id = ?`,
        [row.id]
      );
      await conn.query(
        `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
         VALUES (?, ?, 'invoiced', ?, ?)`,
        [row.id, row.repair_status, actorUser.id, `Digital invoice ${invoiceNumber} issued (BDT ${totalAmount})`]
      );
    }

    await createNotification(
      {
        userId: row.customer_id,
        type: 'invoice_payment',
        title: `Repair Invoice Issued (${invoiceNumber})`,
        message: `Total payable BDT ${totalAmount.toLocaleString()} for job ${row.job_card_number}. Review & pay or download PDF.`,
        linkUrl: `/repair-jobs/${row.id}`,
        referenceType: 'repair_invoice',
        referenceId: invoiceId,
      },
      conn
    );

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: 'REPAIR_INVOICE_GENERATED',
        entityType: 'repair_invoice',
        entityId: invoiceId,
        details: { jobCardId: row.id, invoiceNumber, totalAmount },
      },
      conn
    );

    await conn.commit();
    return getInvoiceDetail(invoiceId, actorUser);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function getInvoiceDetail(invoiceIdOrNumber, actorUser) {
  const { invoice, row } = await resolveInvoiceAndAssertAccess(invoiceIdOrNumber, actorUser);

  const [[items], [payments], [warranties], [vehicles]] = await Promise.all([
    pool.query('SELECT * FROM repair_invoice_items WHERE invoice_id = ? ORDER BY created_at ASC', [invoice.id]),
    pool.query('SELECT * FROM repair_payments WHERE invoice_id = ? ORDER BY created_at DESC', [invoice.id]),
    pool.query('SELECT * FROM repair_warranties WHERE job_card_id = ? ORDER BY created_at DESC', [invoice.job_card_id]),
    row.vehicle_id
      ? pool.query('SELECT * FROM customer_vehicles WHERE id = ? LIMIT 1', [row.vehicle_id])
      : Promise.resolve([[]]),
  ]);

  return {
    ...invoice,
    items,
    payments,
    warranties,
    jobCard: row,
    vehicle: vehicles[0] || null,
  };
}

export async function listInvoicesForActor(actorUser) {
  const role = actorUser?.role;
  const whereParts = [];
  const params = [];

  if (role === 'admin' || role === 'super_admin') {
    whereParts.push('1 = 1');
  } else if (role === 'garage_owner') {
    whereParts.push('(g.owner_user_id = ? OR ri.customer_id = ?)');
    params.push(actorUser.id, actorUser.id);
  } else if (role === 'mechanic') {
    whereParts.push('(am.user_id = ? OR bm.user_id = ? OR ri.customer_id = ?)');
    params.push(actorUser.id, actorUser.id, actorUser.id);
  } else {
    whereParts.push('ri.customer_id = ?');
    params.push(actorUser.id);
  }

  const [rows] = await pool.query(
    `SELECT ri.*, rjc.job_card_number, rjc.repair_status, rjc.vehicle_id,
            g.name AS garage_name, cu.name AS customer_name,
            cv.brand_name AS vehicle_brand, cv.model_name AS vehicle_model, cv.registration_no
     FROM repair_invoices ri
     INNER JOIN repair_job_cards rjc ON rjc.id = ri.job_card_id
     INNER JOIN service_bookings sb ON sb.id = rjc.booking_id
     INNER JOIN users cu ON cu.id = ri.customer_id
     LEFT JOIN garages g ON g.id = ri.garage_id
     LEFT JOIN mechanics am ON am.id = rjc.assigned_mechanic_id
     LEFT JOIN mechanics bm ON bm.id = sb.mechanic_id
     LEFT JOIN customer_vehicles cv ON cv.id = rjc.vehicle_id
     WHERE ${whereParts.join(' AND ')}
     ORDER BY ri.created_at DESC`,
    params
  );
  return rows;
}

export async function getInvoicePdfData(invoiceIdOrNumber, actorUser) {
  const detail = await getInvoiceDetail(invoiceIdOrNumber, actorUser);
  const buffer = await generateRepairInvoicePdfBuffer({
    invoice: detail,
    items: detail.items,
    payments: detail.payments,
    warranties: detail.warranties,
    jobCard: detail.jobCard,
    vehicle: detail.vehicle,
  });
  return {
    buffer,
    filename: `${detail.invoice_number}.pdf`,
  };
}

export async function recordOrPayRepairInvoice(invoiceIdOrNumber, actorUser, body = {}) {
  assertNoForbiddenPaymentSecrets(body);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { invoice, row, isCustomer, isGarageOwner, isAdmin } = await resolveInvoiceAndAssertAccess(
      invoiceIdOrNumber,
      actorUser,
      conn,
      { lock: true }
    );

    if (invoice.invoice_status === 'void') {
      throw new AppError('Voided invoices cannot accept payments.', 400, 'INVOICE_VOID');
    }
    const due = Number(invoice.amount_due || 0);
    if (due <= 0.009 || invoice.payment_status === 'paid') {
      throw new AppError('This invoice is already fully paid.', 409, 'INVOICE_ALREADY_PAID');
    }

    const allowedMethods = new Set(['cash', 'cod', 'bkash', 'nagad', 'online_card', 'bank_transfer']);
    const paymentMethod = String(body.paymentMethod || 'cash').trim().toLowerCase();
    if (!allowedMethods.has(paymentMethod)) {
      throw new AppError('Unsupported repair payment method.', 400, 'UNSUPPORTED_PAYMENT_METHOD');
    }

    if (paymentMethod === 'cash' && !isGarageOwner && !isAdmin) {
      throw new AppError('Cash counter payments must be recorded by an authorized garage owner or admin.', 403, 'FORBIDDEN');
    }
    if (!isCustomer && !isGarageOwner && !isAdmin) {
      throw new AppError('You are not authorized to record payment on this invoice.', 403, 'FORBIDDEN');
    }

    const amount = Math.round((Number(body.amount) || due) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError('Payment amount must be positive.', 400, 'VALIDATION_ERROR');
    }
    if (amount > due + 0.009) {
      throw new AppError(`Payment amount (BDT ${amount}) exceeds remaining balance (BDT ${due}).`, 409, 'OVERPAYMENT_NOT_ALLOWED');
    }

    const txRef = body.transactionReference
      ? String(body.transactionReference).trim().slice(0, 110)
      : `RPAY-${Date.now().toString().slice(-6)}-${crypto.randomInt(1000, 9999)}`;

    const [[dupRef]] = await conn.query('SELECT id FROM repair_payments WHERE transaction_reference = ? LIMIT 1', [txRef]);
    if (dupRef) {
      throw new AppError(`Duplicate payment reference '${txRef}'. Payment aborted.`, 409, 'DUPLICATE_PAYMENT_REFERENCE');
    }

    const isDigital = ['bkash', 'nagad', 'online_card', 'bank_transfer'].includes(paymentMethod);
    const providerMode =
      paymentMethod === 'cash' ? 'cash_counter' : paymentMethod === 'cod' ? 'cod' : 'sandbox_demo';

    // Customers initiating COD create a pending_verification payment until garage/admin confirms cash receipt
    const paymentStatus =
      paymentMethod === 'cod' && isCustomer && !isGarageOwner && !isAdmin
        ? 'pending_verification'
        : isDigital && body.sandboxConfirmed === false
          ? 'pending_verification'
          : 'verified';

    const accountMasked = body.accountNumber ? maskAccountNumber(body.accountNumber) : null;
    const paymentId = `RPAY-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

    await conn.query(
      `INSERT INTO repair_payments
        (id, invoice_id, customer_id, amount, payment_method, provider_mode, transaction_reference, account_masked, payment_status, recorded_by, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'verified', NOW(), NULL))`,
      [
        paymentId,
        invoice.id,
        invoice.customer_id,
        amount,
        paymentMethod,
        providerMode,
        txRef,
        accountMasked,
        paymentStatus,
        actorUser.id,
        paymentStatus,
      ]
    );

    let newPaid = Number(invoice.amount_paid || 0);
    let newDue = Number(invoice.amount_due || 0);
    let invPayStatus = invoice.payment_status;
    let invDocStatus = invoice.invoice_status;

    if (paymentStatus === 'verified') {
      newPaid = Math.round((newPaid + amount) * 100) / 100;
      newDue = Math.round(Math.max(0, Number(invoice.total_amount) - newPaid) * 100) / 100;
      invPayStatus = newDue <= 0.009 ? 'paid' : 'partial';
      invDocStatus = newDue <= 0.009 ? 'paid' : 'partially_paid';
    } else {
      invPayStatus = 'pending_verification';
    }

    await conn.query(
      `UPDATE repair_invoices
       SET amount_paid = ?, amount_due = ?, payment_status = ?, invoice_status = ?
       WHERE id = ?`,
      [newPaid, newDue, invPayStatus, invDocStatus, invoice.id]
    );

    if (invPayStatus === 'paid' && row.repair_status !== 'closed') {
      await conn.query(`UPDATE repair_job_cards SET repair_status = 'closed', closed_at = NOW() WHERE id = ?`, [row.id]);
      await conn.query(
        `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
         VALUES (?, ?, 'closed', ?, ?)`,
        [row.id, row.repair_status, actorUser.id, `Invoice ${invoice.invoice_number} paid in full via ${paymentMethod}`]
      );
    }

    const targets = new Set([invoice.customer_id, row.garage_owner_user_id].filter(Boolean));
    for (const targetId of targets) {
      await createNotification(
        {
          userId: targetId,
          type: 'invoice_payment',
          title: `Payment ${paymentStatus === 'verified' ? 'Confirmed' : 'Pending'} — ${invoice.invoice_number}`,
          message: `BDT ${amount.toLocaleString()} via ${paymentMethod.toUpperCase()} (${txRef}). Remaining due: BDT ${newDue.toLocaleString()}.`,
          linkUrl: `/repair-jobs/${row.id}`,
          referenceType: 'repair_invoice',
          referenceId: invoice.id,
        },
        conn
      );
    }

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: 'REPAIR_PAYMENT_RECORDED',
        entityType: 'repair_payment',
        entityId: paymentId,
        details: { invoiceId: invoice.id, amount, paymentMethod, paymentStatus, txRef },
      },
      conn
    );

    await conn.commit();
    return getInvoiceDetail(invoice.id, actorUser);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function verifyPendingRepairPayment(paymentId, actorUser) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[pay]] = await conn.query('SELECT * FROM repair_payments WHERE id = ? LIMIT 1 FOR UPDATE', [paymentId]);
    if (!pay) throw new AppError('Repair payment record not found.', 404, 'PAYMENT_NOT_FOUND');

    const { invoice, row, isGarageOwner, isAdmin } = await resolveInvoiceAndAssertAccess(pay.invoice_id, actorUser, conn, { lock: true });
    if (!isGarageOwner && !isAdmin) throw new AppError('Only garage owner or admin can verify cash/COD payments.', 403, 'FORBIDDEN');
    if (pay.payment_status === 'verified') throw new AppError('Payment is already verified.', 409, 'ALREADY_VERIFIED');

    const amount = Number(pay.amount);
    const due = Number(invoice.amount_due || 0);
    if (amount > due + 0.009) {
      throw new AppError('Payment exceeds remaining invoice balance.', 409, 'OVERPAYMENT_NOT_ALLOWED');
    }

    const newPaid = Math.round((Number(invoice.amount_paid || 0) + amount) * 100) / 100;
    const newDue = Math.round(Math.max(0, Number(invoice.total_amount) - newPaid) * 100) / 100;
    const invPayStatus = newDue <= 0.009 ? 'paid' : 'partial';
    const invDocStatus = newDue <= 0.009 ? 'paid' : 'partially_paid';

    await conn.query(`UPDATE repair_payments SET payment_status = 'verified', paid_at = NOW(), recorded_by = ? WHERE id = ?`, [actorUser.id, pay.id]);
    await conn.query(`UPDATE repair_invoices SET amount_paid = ?, amount_due = ?, payment_status = ?, invoice_status = ? WHERE id = ?`, [
      newPaid,
      newDue,
      invPayStatus,
      invDocStatus,
      invoice.id,
    ]);

    if (invPayStatus === 'paid' && row.repair_status !== 'closed') {
      await conn.query(`UPDATE repair_job_cards SET repair_status = 'closed', closed_at = NOW() WHERE id = ?`, [row.id]);
      await conn.query(
        `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
         VALUES (?, ?, 'closed', ?, ?)`,
        [row.id, row.repair_status, actorUser.id, `Payment ${pay.transaction_reference} verified`]
      );
    }

    await createNotification(
      {
        userId: invoice.customer_id,
        type: 'invoice_payment',
        title: `COD / Counter Payment Verified (${invoice.invoice_number})`,
        message: `Your payment of BDT ${amount.toLocaleString()} has been verified.`,
        linkUrl: `/repair-jobs/${row.id}`,
        referenceType: 'repair_invoice',
        referenceId: invoice.id,
      },
      conn
    );

    await conn.commit();
    return getInvoiceDetail(invoice.id, actorUser);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
