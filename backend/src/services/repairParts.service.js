import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { createOrderForUser } from './order.service.js';
import { createNotification } from './notification.service.js';
import { logAuditAction } from './audit.service.js';
import { assertJobCardAccess } from './repairAuth.helper.js';
import { getJobCardDetail } from './repairJob.service.js';

export async function addRepairJobPart(jobCardId, actorUser, body = {}) {
  const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isAdmin) {
    throw new AppError('Only authorized garage owners or assigned mechanics can add parts to a repair job.', 403, 'FORBIDDEN');
  }

  const quantity = Math.max(1, Math.min(100, Number(body.quantity) || 1));
  const sourceType = ['partsbondhu_marketplace', 'external_supplier', 'customer_supplied'].includes(body.sourceType)
    ? body.sourceType
    : body.productId
      ? 'partsbondhu_marketplace'
      : 'external_supplier';

  let productId = null;
  let partName = String(body.partName || '').trim();
  let unitPrice = Number(body.unitPrice || 0);

  if (sourceType === 'partsbondhu_marketplace') {
    if (!body.productId) {
      throw new AppError('Select an existing marketplace product for PartsBondhu marketplace sourcing.', 400, 'VALIDATION_ERROR');
    }
    // Always fetch authoritative price from MySQL catalog; never reduce inventory here!
    const [[prod]] = await pool.query(
      `SELECT p.id, p.name, p.price, p.status, p.approval_status
       FROM products p WHERE p.id = ? LIMIT 1`,
      [body.productId]
    );
    if (!prod || prod.status !== 'active' || prod.approval_status !== 'approved') {
      throw new AppError('Selected marketplace product is unavailable.', 400, 'PRODUCT_UNAVAILABLE');
    }
    productId = prod.id;
    partName = prod.name;
    unitPrice = Number(prod.price);
  } else {
    if (partName.length < 2) {
      throw new AppError('External part name is required.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new AppError('Unit price cannot be negative.', 400, 'VALIDATION_ERROR');
    }
    if (sourceType === 'customer_supplied') unitPrice = 0;
  }

  const totalPrice = Math.round(unitPrice * quantity * 100) / 100;
  const id = `RJP-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

  await pool.query(
    `INSERT INTO repair_job_parts
      (id, job_card_id, product_id, part_name, quantity, unit_price, total_price, source_type, arrival_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'estimated')`,
    [id, row.id, productId, partName, quantity, unitPrice, totalPrice, sourceType]
  );

  return getJobCardDetail(row.id, actorUser);
}

export async function updateRepairJobPartStatus(jobCardId, partRowId, actorUser, body = {}) {
  const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isAdmin) {
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }

  const [[partRow]] = await pool.query(
    'SELECT * FROM repair_job_parts WHERE id = ? AND job_card_id = ? LIMIT 1',
    [partRowId, row.id]
  );
  if (!partRow) throw new AppError('Repair part row not found.', 404, 'PART_ROW_NOT_FOUND');

  const allowedArrival = new Set(['estimated', 'order_requested', 'ordered', 'arrived', 'installed']);
  const nextArrival = body.arrivalStatus && allowedArrival.has(body.arrivalStatus) ? body.arrivalStatus : partRow.arrival_status;
  const nextQty =
    body.quantity !== undefined && !partRow.marketplace_order_item_id
      ? Math.max(1, Math.min(100, Number(body.quantity) || partRow.quantity))
      : partRow.quantity;
  const nextTotal = Math.round(Number(partRow.unit_price) * nextQty * 100) / 100;

  await pool.query(
    'UPDATE repair_job_parts SET quantity = ?, total_price = ?, arrival_status = ? WHERE id = ?',
    [nextQty, nextTotal, nextArrival, partRow.id]
  );

  return getJobCardDetail(row.id, actorUser);
}

export async function deleteRepairJobPart(jobCardId, partRowId, actorUser) {
  const { row, isGarageOwner, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isGarageOwner && !isProvider && !isAdmin) throw new AppError('Forbidden.', 403, 'FORBIDDEN');

  const [[partRow]] = await pool.query(
    'SELECT * FROM repair_job_parts WHERE id = ? AND job_card_id = ? LIMIT 1',
    [partRowId, row.id]
  );
  if (!partRow) throw new AppError('Part row not found.', 404, 'PART_ROW_NOT_FOUND');
  if (partRow.marketplace_order_id) {
    throw new AppError('Cannot delete a part row already linked to a placed marketplace order.', 409, 'PART_ALREADY_ORDERED');
  }

  await pool.query('DELETE FROM repair_job_parts WHERE id = ?', [partRow.id]);
  return getJobCardDetail(row.id, actorUser);
}

/**
 * Places a real marketplace order through Phase 2 createOrderForUser (handling stock locks & inventory_movements),
 * then links the resulting order & order_items to repair_job_parts to prevent duplicate orders/stock deductions.
 */
export async function orderJobPartsThroughMarketplace(jobCardId, actorUser, body = {}, ipAddress = null) {
  const { row, isProvider, isCustomer, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isCustomer && !isAdmin) {
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }

  const requestedIds = Array.isArray(body.partRowIds) ? body.partRowIds.filter(Boolean) : [];
  let selectedParts = [];
  if (requestedIds.length > 0) {
    const ph = requestedIds.map(() => '?').join(',');
    const [rows] = await pool.query(
      `SELECT * FROM repair_job_parts
       WHERE job_card_id = ? AND id IN (${ph}) AND source_type = 'partsbondhu_marketplace'`,
      [row.id, ...requestedIds]
    );
    selectedParts = rows;
  } else {
    const [rows] = await pool.query(
      `SELECT * FROM repair_job_parts
       WHERE job_card_id = ? AND source_type = 'partsbondhu_marketplace' AND marketplace_order_item_id IS NULL`,
      [row.id]
    );
    selectedParts = rows;
  }

  if (selectedParts.length === 0) {
    throw new AppError('No eligible PartsBondhu marketplace parts found for ordering.', 400, 'VALIDATION_ERROR');
  }

  for (const sp of selectedParts) {
    if (sp.marketplace_order_id || sp.marketplace_order_item_id || sp.arrival_status === 'ordered') {
      throw new AppError(
        `"${sp.part_name}" has already been ordered via Order #${sp.marketplace_order_id}. Duplicate stock deduction blocked.`,
        409,
        'PART_ALREADY_ORDERED'
      );
    }
    if (!sp.product_id) {
      throw new AppError(`"${sp.part_name}" is missing a linked catalog product ID.`, 400, 'VALIDATION_ERROR');
    }
  }

  // Reuse Phase 2 transactional checkout + stock deduction engine directly
  const orderPayload = {
    deliveryAddress: body.deliveryAddress || row.garage_address || 'Dhaka Workshop',
    shippingCity: body.shippingCity || row.garage_city || 'Dhaka',
    recipientName: body.recipientName || row.garage_name || actorUser.name || 'PartsBondhu Recipient',
    recipientPhone: body.recipientPhone || row.garage_phone || '+8801700000000',
    deliveryMethod: body.deliveryMethod || 'courier',
    paymentMethod: body.paymentMethod || 'cod',
    notes: `Repair Job ${row.job_card_number} spare parts procurement`,
    items: selectedParts.map((sp) => ({ productId: sp.product_id, quantity: Number(sp.quantity) })),
  };

  const orderResult = await createOrderForUser(actorUser.id, orderPayload, {
    role: actorUser.role,
    ipAddress,
  });
  const order = orderResult?.order || orderResult;

  // Link order_items back to repair_job_parts safely
  const [createdOrderItems] = await pool.query(
    'SELECT id, product_id FROM order_items WHERE order_id = ?',
    [order.id]
  );
  const itemByProd = new Map(createdOrderItems.map((oi) => [oi.product_id, oi.id]));

  for (const sp of selectedParts) {
    await pool.query(
      `UPDATE repair_job_parts
       SET marketplace_order_id = ?, marketplace_order_item_id = ?, arrival_status = 'ordered'
       WHERE id = ?`,
      [order.id, itemByProd.get(sp.product_id) || null, sp.id]
    );
  }

  await logAuditAction({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'REPAIR_PARTS_ORDERED_MARKETPLACE',
    entityType: 'repair_job_card',
    entityId: row.id,
    ipAddress,
    details: { orderId: order.id, partRowIds: selectedParts.map((s) => s.id) },
  });

  if (row.customer_id !== actorUser.id) {
    await createNotification({
      userId: row.customer_id,
      type: 'repair_update',
      title: `Spare Parts Ordered for ${row.job_card_number}`,
      message: `Required PartsBondhu parts ordered under #${order.id}.`,
      linkUrl: `/repair-jobs/${row.id}`,
      referenceType: 'repair_job_card',
      referenceId: row.id,
    });
  }

  return {
    order,
    detail: await getJobCardDetail(row.id, actorUser),
  };
}

export async function addLabourCharge(jobCardId, actorUser, body = {}) {
  const { row, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isProvider && !isAdmin) {
    throw new AppError('Only authorized garage owners or assigned mechanics can add labour charges.', 403, 'FORBIDDEN');
  }

  const description = String(body.labourDescription || '').trim();
  const hours = Number(body.hours ?? 1);
  const rate = Number(body.rate ?? 0);

  if (description.length < 3 || !Number.isFinite(hours) || hours <= 0 || !Number.isFinite(rate) || rate < 0) {
    throw new AppError('Valid labour description, positive hours, and non-negative rate are required.', 400, 'VALIDATION_ERROR');
  }

  const totalAmount = Math.round(hours * rate * 100) / 100;
  const id = `RLC-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

  await pool.query(
    `INSERT INTO repair_labour_charges (id, job_card_id, mechanic_id, labour_description, hours, rate, total_amount)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, row.id, body.mechanicId || row.assigned_mechanic_id || null, description, hours, rate, totalAmount]
  );

  return getJobCardDetail(row.id, actorUser);
}

export async function deleteLabourCharge(jobCardId, chargeId, actorUser) {
  const { row, isGarageOwner, isProvider, isAdmin } = await assertJobCardAccess(jobCardId, actorUser);
  if (!isGarageOwner && !isProvider && !isAdmin) throw new AppError('Forbidden.', 403, 'FORBIDDEN');

  const [res] = await pool.query('DELETE FROM repair_labour_charges WHERE id = ? AND job_card_id = ?', [
    chargeId,
    row.id,
  ]);
  if (res.affectedRows === 0) throw new AppError('Labour charge not found.', 404, 'LABOUR_NOT_FOUND');
  return getJobCardDetail(row.id, actorUser);
}
