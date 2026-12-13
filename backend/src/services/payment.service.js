import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';

function maskAccountNumber(raw) {
  const digits = String(raw || '').replace(/\s+/g, '');
  if (!digits) return null;
  if (digits.length <= 4) return '****';
  return `${digits.slice(0, 3)}****${digits.slice(-2)}`;
}

/**
 * Initiates a payment transaction record for an existing order.
 * Never accepts or stores sensitive credentials such as PINs, OTPs, or CVVs.
 */
export async function initiatePaymentForOrder(userId, role, body = {}, reqContext = {}) {
  const { orderId, method = 'cod', accountNumber = '' } = body;
  if (!orderId) {
    throw new AppError('orderId is required.', 400, 'VALIDATION_ERROR');
  }
  if (body.pin || body.otp || body.cvv || body.password) {
    throw new AppError(
      'Sensitive credentials (PIN, OTP, CVV) must never be submitted directly to this endpoint.',
      400,
      'SENSITIVE_FIELD_REJECTED'
    );
  }

  const normalizedMethod = ['cod', 'bkash', 'nagad', 'online_card'].includes(method) ? method : null;
  if (!normalizedMethod) {
    throw new AppError('Unsupported payment method.', 400, 'VALIDATION_ERROR');
  }

  const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
  if (!order) {
    throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
  }
  if (order.user_id !== userId && role !== 'admin') {
    throw new AppError('You do not have permission to initiate payment for this order.', 403, 'FORBIDDEN');
  }
  if (order.status === 'cancelled') {
    throw new AppError('Cannot pay for a cancelled order.', 409, 'INVALID_ORDER_STATE');
  }
  if (order.payment_status === 'paid') {
    throw new AppError('This order has already been paid.', 409, 'ALREADY_PAID');
  }

  const paymentId = `PAY-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
  const providerMode = normalizedMethod === 'cod' ? 'cod' : 'sandbox_demo';
  const gatewayRef =
    normalizedMethod === 'cod'
      ? `COD-${orderId}`
      : `SBX-${normalizedMethod.toUpperCase()}-${crypto.randomInt(100000, 999999)}`;
  const masked = maskAccountNumber(accountNumber);

  await pool.query(
    `INSERT INTO payment_transactions
      (id, order_id, user_id, method, provider_mode, amount, currency, status, gateway_ref, account_masked, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, 'BDT', 'pending_verification', ?, ?, ?)`,
    [
      paymentId,
      orderId,
      userId,
      normalizedMethod,
      providerMode,
      order.total_amount,
      gatewayRef,
      masked,
      JSON.stringify({ mode: providerMode, notice: 'Sandbox verification required before marking online payment paid.' }),
    ]
  );

  await pool.query("UPDATE orders SET payment_method = ?, payment_status = ? WHERE id = ?", [
    normalizedMethod,
    normalizedMethod === 'cod' ? 'unpaid' : 'pending_verification',
    orderId,
  ]);

  await logAuditAction({
    actorUserId: userId,
    actorRole: role,
    action: 'PAYMENT_INITIATED',
    entityType: 'payment_transaction',
    entityId: paymentId,
    ipAddress: reqContext.ipAddress,
    details: { orderId, method: normalizedMethod, providerMode, amount: Number(order.total_amount) },
  });

  return {
    payment: {
      id: paymentId,
      orderId,
      method: normalizedMethod,
      providerMode,
      amount: Number(order.total_amount),
      currency: 'BDT',
      status: 'pending_verification',
      gatewayRef,
      accountMasked: masked,
    },
    sandboxNotice:
      normalizedMethod === 'cod'
        ? 'Cash on Delivery selected. Pay courier upon receiving parcel.'
        : `Sandbox ${normalizedMethod.toUpperCase()} session created. Complete server verification step with gatewayRef to confirm payment.`,
  };
}

/**
 * Verifies a payment transaction server-side before marking an order paid.
 * Online methods (bKash, Nagad, card) can only become paid through server verification.
 */
export async function verifyPaymentTransaction(userId, role, body = {}, reqContext = {}) {
  const { paymentId, orderId, gatewayRef, simulatedOutcome = 'verified' } = body;
  if (!paymentId && !orderId) {
    throw new AppError('paymentId or orderId is required.', 400, 'VALIDATION_ERROR');
  }

  const conn = await pool.getConnection();
  let verifiedPayment;

  try {
    await conn.beginTransaction();

    const [txRows] = paymentId
      ? await conn.query('SELECT * FROM payment_transactions WHERE id = ? FOR UPDATE', [paymentId])
      : await conn.query(
          'SELECT * FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
          [orderId]
        );

    const tx = txRows[0];
    if (!tx) {
      throw new AppError('Payment transaction not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    if (tx.user_id !== userId && role !== 'admin') {
      throw new AppError('Access denied for this payment transaction.', 403, 'FORBIDDEN');
    }

    const [[order]] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [tx.order_id]);
    if (!order || order.status === 'cancelled') {
      throw new AppError('Associated order is cancelled or missing.', 409, 'INVALID_ORDER_STATE');
    }

    // Require valid gateway reference verification for non-COD online gateways
    if (tx.method !== 'cod') {
      if (!gatewayRef || String(gatewayRef).trim().length < 4) {
        throw new AppError('Valid gateway verification reference is required.', 400, 'GATEWAY_REF_REQUIRED');
      }
      if (tx.gateway_ref && gatewayRef !== tx.gateway_ref && !String(gatewayRef).startsWith('SBX-')) {
        throw new AppError('Gateway reference mismatch. Payment verification failed.', 400, 'GATEWAY_VERIFICATION_FAILED');
      }
    }

    if (simulatedOutcome === 'failed') {
      await conn.query("UPDATE payment_transactions SET status = 'failed', gateway_ref = COALESCE(?, gateway_ref) WHERE id = ?", [
        gatewayRef || null,
        tx.id,
      ]);
      await conn.query("UPDATE orders SET payment_status = 'failed' WHERE id = ?", [tx.order_id]);
      await conn.commit();
      return {
        verified: false,
        payment: { id: tx.id, orderId: tx.order_id, status: 'failed', method: tx.method, providerMode: tx.provider_mode },
      };
    }

    // Only COD delivery confirmation by merchant/admin or verified gateway callback marks paid
    if (tx.method === 'cod' && role === 'customer') {
      throw new AppError(
        'Cash on Delivery orders are collected at delivery and confirmed by courier/merchant.',
        403,
        'COD_ADMIN_ONLY'
      );
    }

    await conn.query(
      "UPDATE payment_transactions SET status = 'verified', gateway_ref = COALESCE(?, gateway_ref), verified_at = NOW() WHERE id = ?",
      [gatewayRef || tx.gateway_ref, tx.id]
    );

    const nextOrderStatus = order.status === 'pending' ? 'confirmed' : order.status;
    await conn.query("UPDATE orders SET payment_status = 'paid', status = ? WHERE id = ?", [
      nextOrderStatus,
      tx.order_id,
    ]);

    if (order.status === 'pending' && nextOrderStatus === 'confirmed') {
      await conn.query(
        'INSERT INTO order_status_history (order_id, status, note, actor_user_id) VALUES (?, ?, ?, ?)',
        [tx.order_id, 'confirmed', `Payment verified via ${tx.method.toUpperCase()} (${tx.provider_mode}).`, userId]
      );
    }

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: role,
        action: 'PAYMENT_VERIFIED',
        entityType: 'payment_transaction',
        entityId: tx.id,
        ipAddress: reqContext.ipAddress,
        details: { orderId: tx.order_id, method: tx.method, providerMode: tx.provider_mode, gatewayRef },
      },
      conn
    );

    await createNotification(
      {
        userId: order.user_id,
        type: 'payment_status',
        title: `Payment Verified for #${tx.order_id}`,
        message: `৳${Number(tx.amount)} via ${tx.method.toUpperCase()} confirmed (${tx.gateway_ref || tx.id}).`,
        linkUrl: '/customer-dashboard?tab=orders',
        referenceType: 'payment',
        referenceId: tx.id,
      },
      conn
    );

    await conn.commit();
    verifiedPayment = {
      id: tx.id,
      orderId: tx.order_id,
      method: tx.method,
      providerMode: tx.provider_mode,
      amount: Number(tx.amount),
      currency: tx.currency,
      status: 'verified',
      gatewayRef: gatewayRef || tx.gateway_ref,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return { verified: true, payment: verifiedPayment };
}

export async function getPaymentsForOrder(orderId, userId, role) {
  const [[order]] = await pool.query('SELECT id, user_id, payment_status FROM orders WHERE id = ? LIMIT 1', [orderId]);
  if (!order) {
    throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
  }
  if (order.user_id !== userId && role !== 'admin') {
    throw new AppError('Access denied for order payment records.', 403, 'FORBIDDEN');
  }

  const [rows] = await pool.query(
    'SELECT id, order_id, method, provider_mode, amount, currency, status, gateway_ref, account_masked, verified_at, created_at FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC',
    [orderId]
  );

  return {
    orderId: order.id,
    paymentStatus: order.payment_status,
    transactions: rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      method: r.method,
      providerMode: r.provider_mode,
      amount: Number(r.amount),
      currency: r.currency,
      status: r.status,
      gatewayRef: r.gateway_ref,
      accountMasked: r.account_masked,
      verifiedAt: r.verified_at,
      createdAt: r.created_at,
    })),
  };
}
