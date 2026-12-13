import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';
import { getActiveShippingRules } from './shipping.service.js';

const SHIPMENT_STATUSES = [
  'pending_assignment',
  'assigned',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'failed_delivery',
  'returned',
];

/**
 * Extensible Courier Provider Adapter Layer
 * Checks real provider credentials; uses sandbox_mock unless live keys are configured.
 */
export function getCourierProviderCapabilities() {
  const steadfastLive = Boolean(process.env.STEADFAST_API_KEY?.trim() && process.env.STEADFAST_SECRET_KEY?.trim());
  const redxLive = Boolean(process.env.REDX_API_TOKEN?.trim());
  return {
    mode: steadfastLive || redxLive ? 'hybrid' : 'sandbox_mock',
    providers: {
      steadfast: { liveConfigured: steadfastLive, status: steadfastLive ? 'live' : 'sandbox_mock' },
      redx: { liveConfigured: redxLive, status: redxLive ? 'live' : 'sandbox_mock' },
      sundarban: { liveConfigured: false, status: 'manual' },
      'sa-paribahan': { liveConfigured: false, status: 'manual' },
    },
    setupNotice:
      'Live courier dispatch requires valid STEADFAST_API_KEY / STEADFAST_SECRET_KEY or REDX_API_TOKEN in backend/.env. Shipments currently operate via sandbox/manual tracking.',
  };
}

function generateProviderWaybill(courierCode = 'PB') {
  const prefix = String(courierCode || 'PB').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'PB';
  return `${prefix}-BD-${crypto.randomInt(100000, 999999)}`;
}

export async function listCourierPartners({ includeInactive = false } = {}) {
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  const [rows] = await pool.query(`SELECT * FROM courier_partners ${where} ORDER BY name ASC`);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    coverageArea: r.coverage_area,
    providerType: r.provider_type,
    baseFeeDhaka: Number(r.base_fee_dhaka),
    baseFeeOutside: Number(r.base_fee_outside),
    estimatedDays: r.estimated_days,
    contactPhone: r.contact_phone,
    isActive: Boolean(r.is_active),
  }));
}

export async function createCourierPartner(body = {}, actorUserId, ipAddress = null) {
  const name = String(body.name || '').trim();
  const code = String(body.code || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  if (name.length < 2 || code.length < 2) {
    throw new AppError('Courier partner name and code are required.', 400, 'VALIDATION_ERROR');
  }
  const id = `courier-${code}-${crypto.randomInt(100, 999)}`;
  await pool.query(
    `INSERT INTO courier_partners
      (id, name, code, coverage_area, provider_type, base_fee_dhaka, base_fee_outside, estimated_days, contact_phone, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      name,
      code,
      String(body.coverageArea || 'All 64 Districts').trim(),
      ['manual', 'sandbox_mock', 'live_api'].includes(body.providerType) ? body.providerType : 'sandbox_mock',
      Number(body.baseFeeDhaka ?? 120),
      Number(body.baseFeeOutside ?? 180),
      String(body.estimatedDays || '1-3 Days').trim(),
      body.contactPhone ? String(body.contactPhone).trim() : null,
      body.isActive !== false ? 1 : 0,
    ]
  );
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'COURIER_CREATED',
    entityType: 'courier_partner',
    entityId: id,
    ipAddress,
    details: { name, code },
  });
  return listCourierPartners({ includeInactive: true });
}

export async function updateCourierPartner(id, body = {}, actorUserId, ipAddress = null) {
  const [[existing]] = await pool.query('SELECT * FROM courier_partners WHERE id = ? LIMIT 1', [id]);
  if (!existing) {
    throw new AppError('Courier partner not found.', 404, 'COURIER_NOT_FOUND');
  }
  await pool.query(
    `UPDATE courier_partners
     SET name = ?, coverage_area = ?, provider_type = ?, base_fee_dhaka = ?, base_fee_outside = ?,
         estimated_days = ?, contact_phone = ?, is_active = ?
     WHERE id = ?`,
    [
      body.name ?? existing.name,
      body.coverageArea ?? existing.coverage_area,
      ['manual', 'sandbox_mock', 'live_api'].includes(body.providerType) ? body.providerType : existing.provider_type,
      body.baseFeeDhaka !== undefined ? Number(body.baseFeeDhaka) : existing.base_fee_dhaka,
      body.baseFeeOutside !== undefined ? Number(body.baseFeeOutside) : existing.base_fee_outside,
      body.estimatedDays ?? existing.estimated_days,
      body.contactPhone !== undefined ? body.contactPhone : existing.contact_phone,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
      id,
    ]
  );
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'COURIER_UPDATED',
    entityType: 'courier_partner',
    entityId: id,
    ipAddress,
    details: body,
  });
  return listCourierPartners({ includeInactive: true });
}

export async function updateShippingConfig(body = {}, actorUserId, ipAddress = null) {
  const current = await getActiveShippingRules();
  const dhakaBaseFee = Number(body.dhakaBaseFee ?? current.dhakaBaseFee);
  const outsideDhakaFee = Number(body.outsideDhakaFee ?? current.outsideDhakaFee);
  const expressBusFee = Number(body.expressBusFee ?? current.expressBusFee);
  const pickupFee = Number(body.pickupFee ?? current.pickupFee);
  const freeShippingThreshold = Number(body.freeShippingThreshold ?? current.freeShippingThreshold);

  if ([dhakaBaseFee, outsideDhakaFee, expressBusFee, pickupFee, freeShippingThreshold].some((n) => !Number.isFinite(n) || n < 0)) {
    throw new AppError('Shipping fees must be non-negative numbers.', 400, 'VALIDATION_ERROR');
  }

  await pool.query(
    `INSERT INTO shipping_configs (id, dhaka_base_fee, outside_dhaka_fee, express_bus_fee, pickup_fee, free_shipping_threshold, updated_by)
     VALUES ('default', ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       dhaka_base_fee=VALUES(dhaka_base_fee),
       outside_dhaka_fee=VALUES(outside_dhaka_fee),
       express_bus_fee=VALUES(express_bus_fee),
       pickup_fee=VALUES(pickup_fee),
       free_shipping_threshold=VALUES(free_shipping_threshold),
       updated_by=VALUES(updated_by)`,
    [dhakaBaseFee, outsideDhakaFee, expressBusFee, pickupFee, freeShippingThreshold, actorUserId]
  );

  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'SHIPPING_CONFIG_UPDATED',
    entityType: 'shipping_config',
    entityId: 'default',
    ipAddress,
    details: { dhakaBaseFee, outsideDhakaFee, expressBusFee, freeShippingThreshold },
  });

  return getActiveShippingRules();
}

async function hydrateShipments(shipmentRows) {
  if (shipmentRows.length === 0) return [];
  const ids = shipmentRows.map((s) => s.id);
  const [eventRows] = await pool.query(
    'SELECT * FROM shipment_events WHERE shipment_id IN (?) ORDER BY created_at DESC, id DESC',
    [ids]
  );
  const evtMap = new Map();
  for (const ev of eventRows) {
    if (!evtMap.has(ev.shipment_id)) evtMap.set(ev.shipment_id, []);
    evtMap.get(ev.shipment_id).push({
      id: ev.id,
      status: ev.status,
      location: ev.location,
      description: ev.description,
      timestamp: ev.created_at,
    });
  }

  return shipmentRows.map((s) => ({
    id: s.id,
    orderId: s.order_id,
    courierPartnerId: s.courier_partner_id,
    courierName: s.courier_name || 'Unassigned',
    courierCode: s.courier_code || null,
    trackingNumber: s.tracking_number,
    providerMode: s.provider_mode,
    status: s.status,
    estimatedDeliveryDate: s.estimated_delivery_date,
    dispatchedAt: s.dispatched_at,
    deliveredAt: s.delivered_at,
    failureReason: s.failure_reason,
    returnStatus: s.return_status,
    recipientName: s.recipient_name,
    recipientCity: s.recipient_city,
    deliveryAddress: s.delivery_address,
    notes: s.notes,
    createdAt: s.created_at,
    events: evtMap.get(s.id) || [],
  }));
}

async function assertOrderManagePermission(conn, orderId, userId, role) {
  if (role === 'admin') return;
  const [rows] = await conn.query(
    `SELECT oi.id FROM order_items oi
     LEFT JOIN merchants m ON m.id = oi.merchant_id
     WHERE oi.order_id = ? AND (oi.seller_user_id = ? OR m.user_id = ?)
     LIMIT 1`,
    [orderId, userId, userId]
  );
  if (!rows[0]) {
    throw new AppError('You do not have permission to manage delivery for this order.', 403, 'FORBIDDEN');
  }
}

export async function createOrAssignShipment(body = {}, actorUserId, actorRole, ipAddress = null) {
  const { orderId, courierPartnerId, estimatedDeliveryDate, trackingNumber, notes } = body;
  if (!orderId || !courierPartnerId) {
    throw new AppError('orderId and courierPartnerId are required.', 400, 'VALIDATION_ERROR');
  }

  const conn = await pool.getConnection();
  let shipmentId;
  let customerUserId;
  let finalTracking;
  let courierName;

  try {
    await conn.beginTransaction();

    const [[order]] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!order) throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    if (order.status === 'cancelled') {
      throw new AppError('Cannot assign courier to a cancelled order.', 409, 'INVALID_ORDER_STATE');
    }

    await assertOrderManagePermission(conn, orderId, actorUserId, actorRole);

    const [[courier]] = await conn.query('SELECT * FROM courier_partners WHERE id = ? LIMIT 1', [courierPartnerId]);
    if (!courier || !courier.is_active) {
      throw new AppError('Selected courier partner is inactive or not found.', 404, 'COURIER_NOT_FOUND');
    }
    courierName = courier.name;
    customerUserId = order.user_id;

    const [[existingShip]] = await conn.query('SELECT * FROM shipments WHERE order_id = ? LIMIT 1', [orderId]);
    finalTracking = trackingNumber?.trim() || existingShip?.tracking_number || generateProviderWaybill(courier.code);
    const estDate = estimatedDeliveryDate || new Date(Date.now() + 2 * 86400_000).toISOString().split('T')[0];

    if (existingShip) {
      shipmentId = existingShip.id;
      await conn.query(
        `UPDATE shipments
         SET courier_partner_id = ?, tracking_number = ?, provider_mode = ?, status = 'assigned',
             estimated_delivery_date = ?, notes = ?, assigned_by = ?
         WHERE id = ?`,
        [courier.id, finalTracking, courier.provider_type === 'live_api' ? 'live_api' : courier.provider_type, estDate, notes || existingShip.notes, actorUserId, shipmentId]
      );
    } else {
      shipmentId = `SHP-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
      await conn.query(
        `INSERT INTO shipments
          (id, order_id, courier_partner_id, tracking_number, provider_mode, status, estimated_delivery_date,
           recipient_name, recipient_city, delivery_address, notes, assigned_by)
         VALUES (?, ?, ?, ?, ?, 'assigned', ?, ?, ?, ?, ?, ?)`,
        [
          shipmentId,
          orderId,
          courier.id,
          finalTracking,
          courier.provider_type === 'live_api' ? 'live_api' : courier.provider_type,
          estDate,
          order.recipient_name,
          order.shipping_city,
          order.delivery_address,
          notes || null,
          actorUserId,
        ]
      );
    }

    await conn.query('UPDATE orders SET tracking_number = ? WHERE id = ?', [finalTracking, orderId]);
    await conn.query(
      'INSERT INTO shipment_events (shipment_id, status, location, description, actor_user_id) VALUES (?, ?, ?, ?, ?)',
      [shipmentId, 'assigned', order.shipping_city || 'Dhaka Dispatch Hub', `Assigned to ${courier.name} (Tracking: ${finalTracking})`, actorUserId]
    );
    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, actor_user_id) VALUES (?, ?, ?, ?)',
      [orderId, order.status, `Courier ${courier.name} assigned (Waybill ${finalTracking})`, actorUserId]
    );

    await logAuditAction(
      {
        actorUserId,
        actorRole,
        action: 'SHIPMENT_ASSIGNED',
        entityType: 'shipment',
        entityId: shipmentId,
        ipAddress,
        details: { orderId, courierPartnerId, trackingNumber: finalTracking },
      },
      conn
    );

    await createNotification(
      {
        userId: customerUserId,
        type: 'delivery',
        title: `Courier Assigned for Order #${orderId}`,
        message: `${courier.name} assigned to deliver your spare parts. Tracking #${finalTracking}.`,
        linkUrl: '/customer-dashboard?tab=track',
        referenceType: 'shipment',
        referenceId: shipmentId,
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

  return getShipmentById(shipmentId);
}

export async function updateShipmentStatus(shipmentId, body = {}, actorUserId, actorRole, ipAddress = null) {
  const nextStatus = String(body.status || '').trim();
  if (!SHIPMENT_STATUSES.includes(nextStatus)) {
    throw new AppError(`Invalid shipment status "${nextStatus}".`, 400, 'VALIDATION_ERROR');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[ship]] = await conn.query('SELECT * FROM shipments WHERE id = ? FOR UPDATE', [shipmentId]);
    if (!ship) throw new AppError('Shipment not found.', 404, 'SHIPMENT_NOT_FOUND');

    await assertOrderManagePermission(conn, ship.order_id, actorUserId, actorRole);

    const failureReason =
      nextStatus === 'failed_delivery'
        ? String(body.failureReason || 'Customer unreachable at delivery location').slice(0, 255)
        : ship.failure_reason;
    const returnStatus =
      body.returnStatus && ['none', 'requested', 'in_return', 'returned'].includes(body.returnStatus)
        ? body.returnStatus
        : nextStatus === 'returned'
        ? 'returned'
        : nextStatus === 'failed_delivery'
        ? 'requested'
        : ship.return_status;

    const dispatchedSql = ['picked_up', 'in_transit', 'out_for_delivery'].includes(nextStatus) && !ship.dispatched_at ? ', dispatched_at = NOW()' : '';
    const deliveredSql = nextStatus === 'delivered' ? ', delivered_at = NOW()' : '';

    await conn.query(
      `UPDATE shipments
       SET status = ?, failure_reason = ?, return_status = ? ${dispatchedSql} ${deliveredSql}
       WHERE id = ?`,
      [nextStatus, failureReason, returnStatus, shipmentId]
    );

    await conn.query(
      'INSERT INTO shipment_events (shipment_id, status, location, description, actor_user_id) VALUES (?, ?, ?, ?, ?)',
      [
        shipmentId,
        nextStatus,
        body.location || ship.recipient_city || 'Transit Hub',
        body.description || `Shipment status updated to ${nextStatus.replace(/_/g, ' ')}`,
        actorUserId,
      ]
    );

    const [[order]] = await conn.query('SELECT user_id, status FROM orders WHERE id = ? LIMIT 1', [ship.order_id]);
    if (order) {
      let syncedOrderStatus = null;
      if (['picked_up', 'in_transit', 'out_for_delivery'].includes(nextStatus) && ['pending', 'confirmed', 'processing'].includes(order.status)) {
        syncedOrderStatus = 'shipped';
      } else if (nextStatus === 'delivered' && order.status !== 'delivered' && order.status !== 'cancelled') {
        syncedOrderStatus = 'delivered';
      }

      if (syncedOrderStatus) {
        await conn.query('UPDATE orders SET status = ? WHERE id = ?', [syncedOrderStatus, ship.order_id]);
        await conn.query('UPDATE order_items SET item_status = ? WHERE order_id = ?', [syncedOrderStatus, ship.order_id]);
        await conn.query(
          'INSERT INTO order_status_history (order_id, status, note, actor_user_id) VALUES (?, ?, ?, ?)',
          [ship.order_id, syncedOrderStatus, `Synced from shipment ${ship.tracking_number} (${nextStatus})`, actorUserId]
        );
      }

      await createNotification(
        {
          userId: order.user_id,
          type: 'delivery',
          title: `Shipment Update: ${nextStatus.replace(/_/g, ' ').toUpperCase()}`,
          message: `Order #${ship.order_id} (${ship.tracking_number}): ${body.description || nextStatus.replace(/_/g, ' ')}.`,
          linkUrl: '/customer-dashboard?tab=track',
          referenceType: 'shipment',
          referenceId: shipmentId,
        },
        conn
      );
    }

    await logAuditAction(
      {
        actorUserId,
        actorRole,
        action: 'SHIPMENT_STATUS_UPDATED',
        entityType: 'shipment',
        entityId: shipmentId,
        ipAddress,
        details: { orderId: ship.order_id, status: nextStatus, failureReason, returnStatus },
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

  return getShipmentById(shipmentId);
}

export async function getShipmentById(shipmentId) {
  const [rows] = await pool.query(
    `SELECT s.*, cp.name AS courier_name, cp.code AS courier_code
     FROM shipments s
     LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
     WHERE s.id = ? LIMIT 1`,
    [shipmentId]
  );
  if (!rows[0]) throw new AppError('Shipment not found.', 404, 'SHIPMENT_NOT_FOUND');
  const [hydrated] = await hydrateShipments(rows);
  return hydrated;
}

export async function listShipmentsForRole(userId, role) {
  let rows;
  if (role === 'admin') {
    [rows] = await pool.query(
      `SELECT s.*, cp.name AS courier_name, cp.code AS courier_code
       FROM shipments s
       LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
       ORDER BY s.created_at DESC LIMIT 100`
    );
  } else if (role === 'merchant' || role === 'individual_seller') {
    [rows] = await pool.query(
      `SELECT DISTINCT s.*, cp.name AS courier_name, cp.code AS courier_code
       FROM shipments s
       INNER JOIN order_items oi ON oi.order_id = s.order_id
       LEFT JOIN merchants m ON m.id = oi.merchant_id
       LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
       WHERE oi.seller_user_id = ? OR m.user_id = ?
       ORDER BY s.created_at DESC LIMIT 100`,
      [userId, userId]
    );
  } else {
    [rows] = await pool.query(
      `SELECT s.*, cp.name AS courier_name, cp.code AS courier_code
       FROM shipments s
       INNER JOIN orders o ON o.id = s.order_id
       LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
       WHERE o.user_id = ?
       ORDER BY s.created_at DESC LIMIT 100`,
      [userId]
    );
  }
  return hydrateShipments(rows);
}

export async function trackShipmentForUser(trackingOrOrderId, userId, role) {
  const [rows] = await pool.query(
    `SELECT s.*, o.user_id AS owner_user_id, cp.name AS courier_name, cp.code AS courier_code
     FROM shipments s
     INNER JOIN orders o ON o.id = s.order_id
     LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
     WHERE s.tracking_number = ? OR s.order_id = ?
     LIMIT 1`,
    [trackingOrOrderId, trackingOrOrderId]
  );
  if (!rows[0]) {
    throw new AppError('No shipment record found for that tracking or order number.', 404, 'SHIPMENT_NOT_FOUND');
  }
  if (role !== 'admin' && rows[0].owner_user_id !== userId) {
    // Allow merchant/seller if they own items in order
    const conn = pool;
    const [sellerRows] = await conn.query(
      `SELECT oi.id FROM order_items oi
       LEFT JOIN merchants m ON m.id = oi.merchant_id
       WHERE oi.order_id = ? AND (oi.seller_user_id = ? OR m.user_id = ?) LIMIT 1`,
      [rows[0].order_id, userId, userId]
    );
    if (!sellerRows[0]) {
      throw new AppError('Access denied to this shipment record.', 403, 'FORBIDDEN');
    }
  }
  const [hydrated] = await hydrateShipments(rows);
  return hydrated;
}
