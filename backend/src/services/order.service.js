import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { calculateShippingFeeLive, getActiveShippingRules } from './shipping.service.js';
import { adjustStockTx } from './inventory.service.js';
import { clearCartForUser } from './cart.service.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';
import { validateOrderCreatePayload } from '../validators/phase2.validator.js';

const ALLOWED_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'delivered', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

async function resolveShippingDetails(userId, payload, conn = pool) {
  if (payload.addressId) {
    const [[addr]] = await conn.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ? LIMIT 1',
      [payload.addressId, userId]
    );
    if (!addr) {
      throw new AppError('Selected delivery address was not found.', 404, 'ADDRESS_NOT_FOUND');
    }
    return {
      addressId: addr.id,
      recipientName: addr.recipient_name,
      recipientPhone: addr.phone,
      shippingCity: addr.city,
      deliveryAddress: `${addr.street_address}, ${addr.city}`,
    };
  }

  const [[userRow]] = await conn.query('SELECT name, phone, location FROM users WHERE id = ? LIMIT 1', [userId]);
  const deliveryAddress = payload.deliveryAddress || '';
  if (!deliveryAddress || deliveryAddress.length < 5) {
    throw new AppError('A complete delivery street address or saved address ID is required.', 400, 'VALIDATION_ERROR');
  }

  return {
    addressId: null,
    recipientName: payload.recipientName || userRow?.name || 'Customer',
    recipientPhone: payload.recipientPhone || userRow?.phone || '+880',
    shippingCity: payload.shippingCity || 'Dhaka',
    deliveryAddress,
  };
}

/**
 * Loads authoritative product rows and requested quantities either from the user's MySQL cart
 * or from explicit productId+quantity pairs (never trusting client prices).
 */
async function loadRequestedLineItems(userId, explicitItems = null, conn = pool, lockInventory = false) {
  let requested = [];

  if (Array.isArray(explicitItems) && explicitItems.length > 0) {
    requested = explicitItems.map((entry) => ({
      productId: String(entry.productId || '').trim(),
      quantity: Number(entry.quantity || 1),
    }));
  } else {
    const [[cart]] = await conn.query('SELECT id FROM carts WHERE user_id = ? LIMIT 1', [userId]);
    if (cart) {
      const [cartRows] = await conn.query(
        'SELECT product_id, quantity FROM cart_items WHERE cart_id = ? ORDER BY id ASC',
        [cart.id]
      );
      requested = cartRows.map((r) => ({ productId: r.product_id, quantity: Number(r.quantity) }));
    }
  }

  if (requested.length === 0) {
    throw new AppError('Your cart is empty. Add spare parts before checking out.', 400, 'EMPTY_CART');
  }

  // Deduplicate productIds cleanly in deterministic order to avoid lock deadlocks
  const qtyByProduct = new Map();
  for (const item of requested) {
    if (!item.productId || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw new AppError('Each cart item must have a valid product and integer quantity between 1 and 100.', 400, 'VALIDATION_ERROR');
    }
    qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
  }

  const productIds = Array.from(qtyByProduct.keys()).sort();
  const lockSql = lockInventory ? 'FOR UPDATE' : '';
  const [dbProducts] = await conn.query(
    `SELECT p.id, p.name, p.part_number, p.price, p.status, p.approval_status,
            p.merchant_id, p.seller_user_id,
            inv.stock_quantity, inv.in_stock
     FROM products p
     INNER JOIN inventory inv ON inv.product_id = p.id
     WHERE p.id IN (?)
     ${lockSql}`,
    [productIds]
  );

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));
  const items = [];
  const issues = [];

  for (const pid of productIds) {
    const qty = qtyByProduct.get(pid);
    const prod = productMap.get(pid);
    if (!prod) {
      issues.push({ productId: pid, code: 'PRODUCT_NOT_FOUND', message: `Product ${pid} no longer exists.` });
      continue;
    }
    if (prod.status !== 'active' || prod.approval_status !== 'approved') {
      issues.push({ productId: pid, code: 'PRODUCT_UNAVAILABLE', message: `"${prod.name}" is not available.` });
      continue;
    }
    const available = Number(prod.stock_quantity ?? 0);
    if (!prod.in_stock || available < qty) {
      issues.push({
        productId: pid,
        code: 'INSUFFICIENT_STOCK',
        available,
        requested: qty,
        message: `"${prod.name}" has only ${available} unit(s) left in stock.`,
      });
      continue;
    }

    const unitPrice = Number(prod.price);
    items.push({
      productId: prod.id,
      name: prod.name,
      partNumber: prod.part_number,
      merchantId: prod.merchant_id || null,
      sellerUserId: prod.seller_user_id || null,
      unitPrice,
      quantity: qty,
      lineTotal: Math.round(unitPrice * qty * 100) / 100,
    });
  }

  return { items, issues };
}

export async function validateCheckoutForUser(userId, body = {}) {
  const clean = validateOrderCreatePayload(body);
  const { items, issues } = await loadRequestedLineItems(userId, body.items || null, pool, false);

  let shipping = null;
  try {
    shipping = await resolveShippingDetails(userId, clean, pool);
  } catch (err) {
    issues.push({ code: err.code || 'ADDRESS_INVALID', message: err.message });
  }

  const subtotal = Math.round(items.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
  const city = shipping?.shippingCity || clean.shippingCity || 'Dhaka';
  const shippingRules = await getActiveShippingRules();
  const deliveryFee = items.length > 0 ? await calculateShippingFeeLive({ city, deliveryMethod: clean.deliveryMethod, subtotal }) : 0;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;

  return {
    valid: issues.length === 0 && items.length > 0,
    issues,
    items,
    shipping,
    shippingRules,
    pricing: {
      subtotal,
      deliveryFee,
      total,
      currency: 'BDT',
    },
    paymentMethod: clean.paymentMethod,
  };
}

export async function createOrderForUser(userId, body = {}, reqContext = {}) {
  const clean = validateOrderCreatePayload(body);
  const conn = await pool.getConnection();
  let orderId;

  try {
    await conn.beginTransaction();

    const shipping = await resolveShippingDetails(userId, clean, conn);
    const { items, issues } = await loadRequestedLineItems(userId, body.items || null, conn, true);

    if (issues.length > 0) {
      throw new AppError(issues[0].message, issues[0].code === 'INSUFFICIENT_STOCK' ? 409 : 400, issues[0].code);
    }

    const subtotal = Math.round(items.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
    const deliveryFee = await calculateShippingFeeLive({
      city: shipping.shippingCity,
      deliveryMethod: clean.deliveryMethod,
      subtotal,
    });
    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

    orderId = `ORD-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const trackingNumber = `PB-BD-${crypto.randomInt(100000, 999999)}`;
    const initialPaymentStatus = clean.paymentMethod === 'cod' ? 'unpaid' : 'pending_verification';

    await conn.query(
      `INSERT INTO orders
        (id, user_id, subtotal, delivery_fee, total_amount, status, payment_method, payment_status,
         delivery_method, shipping_city, recipient_name, recipient_phone, delivery_address, tracking_number, notes)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        userId,
        subtotal,
        deliveryFee,
        totalAmount,
        clean.paymentMethod,
        initialPaymentStatus,
        clean.deliveryMethod,
        shipping.shippingCity,
        shipping.recipientName,
        shipping.recipientPhone,
        shipping.deliveryAddress,
        trackingNumber,
        clean.notes,
      ]
    );

    for (const item of items) {
      await conn.query(
        `INSERT INTO order_items
          (order_id, product_id, merchant_id, seller_user_id, product_name, part_number, unit_price, quantity, item_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          orderId,
          item.productId,
          item.merchantId,
          item.sellerUserId,
          item.name,
          item.partNumber,
          item.unitPrice,
          item.quantity,
        ]
      );

      await adjustStockTx(conn, {
        productId: item.productId,
        actorUserId: userId,
        movementType: 'sale_deduction',
        quantityDelta: -item.quantity,
        referenceType: 'order',
        referenceId: orderId,
        note: `Stock deducted for order ${orderId}`,
      });
    }

    await conn.query(
      `INSERT INTO order_status_history (order_id, status, note, actor_user_id)
       VALUES (?, 'pending', ?, ?)`,
      [
        orderId,
        `Order placed with ${clean.paymentMethod.toUpperCase()} (${clean.deliveryMethod}).`,
        userId,
      ]
    );

    const paymentId = `PAY-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    await conn.query(
      `INSERT INTO payment_transactions
        (id, order_id, user_id, method, provider_mode, amount, currency, status)
       VALUES (?, ?, ?, ?, ?, ?, 'BDT', ?)`,
      [
        paymentId,
        orderId,
        userId,
        clean.paymentMethod,
        clean.paymentMethod === 'cod' ? 'cod' : 'sandbox_demo',
        totalAmount,
        clean.paymentMethod === 'cod' ? 'pending_verification' : 'initiated',
      ]
    );

    if (!Array.isArray(body.items) || body.items.length === 0) {
      await clearCartForUser(userId, conn);
    }

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: reqContext.role || 'customer',
        action: 'ORDER_CREATED',
        entityType: 'order',
        entityId: orderId,
        ipAddress: reqContext.ipAddress,
        details: { totalAmount, paymentMethod: clean.paymentMethod, itemCount: items.length },
      },
      conn
    );

    await createNotification(
      {
        userId,
        type: 'order_status',
        title: `Order #${orderId} Placed`,
        message: `Your spare parts order totaling ৳${totalAmount} has been created (${clean.paymentMethod.toUpperCase()}).`,
        linkUrl: '/customer-dashboard?tab=orders',
        referenceType: 'order',
        referenceId: orderId,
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

  return getOrderDetails(orderId, userId, 'customer');
}

async function hydrateOrders(orderRows) {
  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => o.id);

  const [itemRows] = await pool.query(
    `SELECT oi.*, p.condition_type,
            (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = oi.product_id ORDER BY pi.is_primary DESC LIMIT 1) AS product_image
     FROM order_items oi
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id IN (?)
     ORDER BY oi.id ASC`,
    [orderIds]
  );

  const [historyRows] = await pool.query(
    'SELECT * FROM order_status_history WHERE order_id IN (?) ORDER BY created_at ASC, id ASC',
    [orderIds]
  );

  const [paymentRows] = await pool.query(
    'SELECT id, order_id, method, provider_mode, amount, currency, status, gateway_ref, account_masked, verified_at, created_at FROM payment_transactions WHERE order_id IN (?) ORDER BY created_at DESC',
    [orderIds]
  );

  const itemsMap = new Map();
  for (const row of itemRows) {
    if (!itemsMap.has(row.order_id)) itemsMap.set(row.order_id, []);
    itemsMap.get(row.order_id).push({
      id: row.id,
      productId: row.product_id,
      merchantId: row.merchant_id,
      sellerUserId: row.seller_user_id,
      name: row.product_name,
      partNumber: row.part_number,
      price: Number(row.unit_price),
      quantity: Number(row.quantity),
      lineTotal: Math.round(Number(row.unit_price) * Number(row.quantity) * 100) / 100,
      itemStatus: row.item_status,
      condition: row.condition_type || 'new',
      image: row.product_image || null,
    });
  }

  const historyMap = new Map();
  for (const h of historyRows) {
    if (!historyMap.has(h.order_id)) historyMap.set(h.order_id, []);
    historyMap.get(h.order_id).push({
      status: h.status,
      note: h.note,
      timestamp: h.created_at,
    });
  }

  const paymentMap = new Map();
  for (const p of paymentRows) {
    if (!paymentMap.has(p.order_id)) paymentMap.set(p.order_id, []);
    paymentMap.get(p.order_id).push({
      id: p.id,
      method: p.method,
      providerMode: p.provider_mode,
      amount: Number(p.amount),
      currency: p.currency,
      status: p.status,
      gatewayRef: p.gateway_ref,
      accountMasked: p.account_masked,
      verifiedAt: p.verified_at,
      createdAt: p.created_at,
    });
  }

  return orderRows.map((o) => ({
    id: o.id,
    userId: o.user_id,
    subtotal: Number(o.subtotal),
    deliveryFee: Number(o.delivery_fee),
    total: Number(o.total_amount),
    status: o.status,
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    deliveryMethod: o.delivery_method,
    shippingCity: o.shipping_city,
    recipientName: o.recipient_name,
    recipientPhone: o.recipient_phone,
    deliveryAddress: o.delivery_address,
    trackingNumber: o.tracking_number,
    notes: o.notes,
    cancelledReason: o.cancelled_reason,
    cancelledAt: o.cancelled_at,
    date: o.created_at ? new Date(o.created_at).toISOString().split('T')[0] : null,
    createdAt: o.created_at,
    items: itemsMap.get(o.id) || [],
    history: historyMap.get(o.id) || [],
    payments: paymentMap.get(o.id) || [],
  }));
}

export async function listOrdersForUser(userId) {
  const [rows] = await pool.query(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
    [userId]
  );
  return hydrateOrders(rows);
}

export async function getOrderDetails(orderId, userId, role) {
  const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
  if (!order) {
    throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
  }

  if (role !== 'admin' && order.user_id !== userId) {
    // Allow merchant/individual_seller to view if order contains their products
    const [sellerItems] = await pool.query(
      `SELECT oi.id FROM order_items oi
       LEFT JOIN merchants m ON m.id = oi.merchant_id
       WHERE oi.order_id = ? AND (oi.seller_user_id = ? OR m.user_id = ?)
       LIMIT 1`,
      [orderId, userId, userId]
    );
    if (!sellerItems[0]) {
      throw new AppError('You do not have access to this order.', 403, 'FORBIDDEN');
    }
  }

  const [hydrated] = await hydrateOrders([order]);
  return hydrated;
}

export async function cancelOrderForUser(orderId, userId, role, reason = 'Cancelled by customer', reqContext = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[order]] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }
    if (role !== 'admin' && order.user_id !== userId) {
      throw new AppError('Only the order owner can cancel this order.', 403, 'FORBIDDEN');
    }
    if (!['pending', 'confirmed'].includes(order.status)) {
      throw new AppError(`Cannot cancel order once it is ${order.status}.`, 409, 'INVALID_ORDER_STATE');
    }

    const [items] = await conn.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    for (const item of items) {
      if (item.product_id) {
        await adjustStockTx(conn, {
          productId: item.product_id,
          actorUserId: userId,
          movementType: 'cancel_restore',
          quantityDelta: Number(item.quantity),
          referenceType: 'order',
          referenceId: orderId,
          note: `Stock restored on order cancellation (${reason || 'Customer request'})`,
        });
      }
    }

    await conn.query(
      `UPDATE orders
       SET status = 'cancelled', cancelled_reason = ?, cancelled_at = NOW()
       WHERE id = ?`,
      [String(reason || 'Cancelled by customer').slice(0, 255), orderId]
    );

    await conn.query("UPDATE order_items SET item_status = 'cancelled' WHERE order_id = ?", [orderId]);
    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, actor_user_id) VALUES (?, ?, ?, ?)',
      [orderId, 'cancelled', String(reason || 'Cancelled by customer').slice(0, 255), userId]
    );

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: role,
        action: 'ORDER_CANCELLED',
        entityType: 'order',
        entityId: orderId,
        ipAddress: reqContext.ipAddress,
        details: { reason },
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

  return getOrderDetails(orderId, userId, role);
}

export async function listOrdersForMerchant(userId, role) {
  let rows;
  if (role === 'admin') {
    [rows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 100');
  } else {
    [rows] = await pool.query(
      `SELECT DISTINCT o.*
       FROM orders o
       INNER JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN merchants m ON m.id = oi.merchant_id
       WHERE oi.seller_user_id = ? OR m.user_id = ?
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [userId, userId]
    );
  }
  return hydrateOrders(rows);
}

export async function updateOrderStatusByMerchant(orderId, userId, role, { status, note = '' }, reqContext = {}) {
  const nextStatus = String(status || '').toLowerCase().trim();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [[order]] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    if (role !== 'admin') {
      const [ownedItems] = await conn.query(
        `SELECT oi.id FROM order_items oi
         LEFT JOIN merchants m ON m.id = oi.merchant_id
         WHERE oi.order_id = ? AND (oi.seller_user_id = ? OR m.user_id = ?)
         LIMIT 1`,
        [orderId, userId, userId]
      );
      if (!ownedItems[0]) {
        throw new AppError('You do not have permission to manage this order.', 403, 'FORBIDDEN');
      }
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      throw new AppError(
        `Invalid status transition from "${order.status}" to "${nextStatus}".`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (nextStatus === 'cancelled') {
      const [items] = await conn.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) {
        if (item.product_id) {
          await adjustStockTx(conn, {
            productId: item.product_id,
            actorUserId: userId,
            movementType: 'cancel_restore',
            quantityDelta: Number(item.quantity),
            referenceType: 'order',
            referenceId: orderId,
            note: `Stock restored after merchant cancellation (${note || 'Merchant update'})`,
          });
        }
      }
      await conn.query(
        "UPDATE orders SET status = 'cancelled', cancelled_reason = ?, cancelled_at = NOW() WHERE id = ?",
        [note || 'Cancelled by merchant', orderId]
      );
    } else {
      await conn.query('UPDATE orders SET status = ? WHERE id = ?', [nextStatus, orderId]);
    }

    if (role === 'admin') {
      await conn.query('UPDATE order_items SET item_status = ? WHERE order_id = ?', [nextStatus, orderId]);
    } else {
      await conn.query(
        `UPDATE order_items oi
         LEFT JOIN merchants m ON m.id = oi.merchant_id
         SET oi.item_status = ?
         WHERE oi.order_id = ? AND (oi.seller_user_id = ? OR m.user_id = ?)`,
        [nextStatus, orderId, userId, userId]
      );
    }

    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, actor_user_id) VALUES (?, ?, ?, ?)',
      [orderId, nextStatus, note || `Order status updated to ${nextStatus}`, userId]
    );

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: role,
        action: 'ORDER_STATUS_UPDATED',
        entityType: 'order',
        entityId: orderId,
        ipAddress: reqContext.ipAddress,
        details: { previousStatus: order.status, nextStatus, note },
      },
      conn
    );

    await createNotification(
      {
        userId: order.user_id,
        type: 'order_status',
        title: `Order #${orderId} is now ${nextStatus.toUpperCase()}`,
        message: note || `Your order status changed from ${order.status} to ${nextStatus}.`,
        linkUrl: '/customer-dashboard?tab=orders',
        referenceType: 'order',
        referenceId: orderId,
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

  return getOrderDetails(orderId, userId, role);
}
