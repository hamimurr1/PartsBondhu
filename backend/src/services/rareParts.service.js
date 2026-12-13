import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';
import { validateOfferPayload, validateRarePartRequestPayload } from '../validators/phase2.validator.js';

function mapOffer(row) {
  return {
    id: row.id,
    requestId: row.request_id,
    sellerId: row.merchant_id || row.seller_user_id,
    sellerUserId: row.seller_user_id,
    sellerName: row.seller_name,
    price: Number(row.price),
    availability: row.availability,
    deliveryDays: row.delivery_days,
    condition: row.condition_notes || 'Verified Quality',
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapRareRequest(row, offers = []) {
  return {
    id: row.id,
    userId: row.user_id,
    customerName: row.customer_name,
    customerCity: row.customer_city,
    customerPhone: row.customer_phone,
    machineType: row.machine_type,
    brand: row.brand,
    model: row.model,
    partName: row.part_name,
    partNumber: row.part_number,
    description: row.description,
    referenceImage: row.reference_image_url,
    status: row.status,
    date: row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : null,
    createdAt: row.created_at,
    offers,
  };
}

export async function listRarePartRequests({ mineOnly = false, userId = null } = {}) {
  const where = mineOnly && userId ? 'WHERE user_id = ?' : '';
  const params = mineOnly && userId ? [userId] : [];
  const [rows] = await pool.query(`SELECT * FROM rare_part_requests ${where} ORDER BY created_at DESC`, params);

  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [offerRows] = await pool.query(
    'SELECT * FROM seller_offers WHERE request_id IN (?) ORDER BY created_at DESC',
    [ids]
  );

  const offerMap = new Map();
  for (const off of offerRows) {
    if (!offerMap.has(off.request_id)) offerMap.set(off.request_id, []);
    offerMap.get(off.request_id).push(mapOffer(off));
  }

  return rows.map((r) => mapRareRequest(r, offerMap.get(r.id) || []));
}

export async function getRarePartRequestById(id) {
  const [[row]] = await pool.query('SELECT * FROM rare_part_requests WHERE id = ? LIMIT 1', [id]);
  if (!row) {
    throw new AppError('Rare part request not found.', 404, 'RARE_REQUEST_NOT_FOUND');
  }
  const [offerRows] = await pool.query(
    'SELECT * FROM seller_offers WHERE request_id = ? ORDER BY created_at DESC',
    [id]
  );
  return mapRareRequest(row, offerRows.map(mapOffer));
}

export async function createRarePartRequest(userId, body = {}, reqContext = {}) {
  const clean = validateRarePartRequestPayload(body);
  const id = `rpr-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

  await pool.query(
    `INSERT INTO rare_part_requests
      (id, user_id, customer_name, customer_city, customer_phone, machine_type, brand, model,
       part_name, part_number, description, reference_image_url, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      id,
      userId,
      clean.customerName,
      clean.customerCity,
      clean.customerPhone,
      clean.machineType,
      clean.brand,
      clean.model,
      clean.partName,
      clean.partNumber,
      clean.description,
      clean.referenceImageUrl,
    ]
  );

  await logAuditAction({
    actorUserId: userId,
    actorRole: reqContext.role,
    action: 'RARE_REQUEST_CREATED',
    entityType: 'rare_part_request',
    entityId: id,
    ipAddress: reqContext.ipAddress,
    details: { partName: clean.partName, brand: clean.brand, model: clean.model },
  });

  return getRarePartRequestById(id);
}

export async function createOfferForRequest(requestId, userId, role, body = {}, reqContext = {}) {
  if (!['merchant', 'individual_seller', 'admin'].includes(role)) {
    throw new AppError('Only verified merchants or sellers can submit rare-part offers.', 403, 'FORBIDDEN');
  }

  const clean = validateOfferPayload(body);
  const [[reqRow]] = await pool.query('SELECT * FROM rare_part_requests WHERE id = ? LIMIT 1', [requestId]);
  if (!reqRow) {
    throw new AppError('Rare part request not found.', 404, 'RARE_REQUEST_NOT_FOUND');
  }
  if (['fulfilled', 'closed'].includes(reqRow.status)) {
    throw new AppError(`Cannot submit an offer for a ${reqRow.status} request.`, 409, 'REQUEST_CLOSED');
  }
  if (reqRow.user_id && reqRow.user_id === userId && role !== 'admin') {
    throw new AppError('You cannot submit a seller offer on your own part request.', 403, 'SELF_OFFER_FORBIDDEN');
  }

  const [[merchantRow]] = await pool.query(
    'SELECT id, shop_name FROM merchants WHERE user_id = ? LIMIT 1',
    [userId]
  );
  const [[userRow]] = await pool.query('SELECT name FROM users WHERE id = ? LIMIT 1', [userId]);

  const sellerName = body.sellerName || merchantRow?.shop_name || userRow?.name || 'Verified Seller';
  const offerId = `off-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

  await pool.query(
    `INSERT INTO seller_offers
      (id, request_id, merchant_id, seller_user_id, seller_name, price, availability, delivery_days, condition_notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      offerId,
      requestId,
      merchantRow?.id || null,
      userId,
      sellerName,
      clean.price,
      clean.availability,
      clean.deliveryDays,
      clean.conditionNotes,
    ]
  );

  if (reqRow.status === 'pending') {
    await pool.query("UPDATE rare_part_requests SET status = 'offers_received' WHERE id = ?", [requestId]);
  }

  await logAuditAction({
    actorUserId: userId,
    actorRole: role,
    action: 'RARE_OFFER_SUBMITTED',
    entityType: 'seller_offer',
    entityId: offerId,
    ipAddress: reqContext.ipAddress,
    details: { requestId, price: clean.price },
  });

  if (reqRow.user_id) {
    await createNotification({
      userId: reqRow.user_id,
      type: 'rare_offer',
      title: `New Quote on ${reqRow.part_name}`,
      message: `${sellerName} quoted ৳${clean.price} (${clean.deliveryDays}) for your ${reqRow.brand} ${reqRow.model} request.`,
      linkUrl: '/rare-parts-request',
      referenceType: 'rare_offer',
      referenceId: offerId,
    });
  }

  const [[created]] = await pool.query('SELECT * FROM seller_offers WHERE id = ?', [offerId]);
  return mapOffer(created);
}

export async function listOffersForUser(userId, role) {
  let rows;
  if (role === 'admin') {
    [rows] = await pool.query('SELECT * FROM seller_offers ORDER BY created_at DESC');
  } else if (role === 'merchant' || role === 'individual_seller') {
    [rows] = await pool.query(
      `SELECT so.*
       FROM seller_offers so
       LEFT JOIN merchants m ON m.id = so.merchant_id
       WHERE so.seller_user_id = ? OR m.user_id = ?
       ORDER BY so.created_at DESC`,
      [userId, userId]
    );
  } else {
    [rows] = await pool.query(
      `SELECT so.*
       FROM seller_offers so
       INNER JOIN rare_part_requests rpr ON rpr.id = so.request_id
       WHERE rpr.user_id = ?
       ORDER BY so.created_at DESC`,
      [userId]
    );
  }
  return rows.map(mapOffer);
}

export async function updateRarePartOffer(offerId, userId, role, body = {}, reqContext = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[offer]] = await conn.query(
      `SELECT so.*, rpr.user_id AS request_owner_id, rpr.status AS request_status, m.user_id AS merchant_owner_id
       FROM seller_offers so
       INNER JOIN rare_part_requests rpr ON rpr.id = so.request_id
       LEFT JOIN merchants m ON m.id = so.merchant_id
       WHERE so.id = ?
       FOR UPDATE`,
      [offerId]
    );

    if (!offer) {
      throw new AppError('Seller offer not found.', 404, 'OFFER_NOT_FOUND');
    }

    const action = body.action || body.status;

    if (action === 'accept' || action === 'accepted' || action === 'decline' || action === 'declined') {
      // ONLY the request owner (or admin) can accept or decline an offer
      if (role !== 'admin' && offer.request_owner_id !== userId) {
        throw new AppError('Only the request owner can accept or decline offers.', 403, 'FORBIDDEN');
      }
      if (offer.status !== 'pending') {
        throw new AppError(`Offer has already been ${offer.status}.`, 409, 'INVALID_OFFER_STATE');
      }

      if (action === 'accept' || action === 'accepted') {
        await conn.query("UPDATE seller_offers SET status = 'accepted' WHERE id = ?", [offerId]);
        await conn.query(
          "UPDATE seller_offers SET status = 'declined' WHERE request_id = ? AND id != ? AND status = 'pending'",
          [offer.request_id, offerId]
        );
        await conn.query("UPDATE rare_part_requests SET status = 'fulfilled' WHERE id = ?", [offer.request_id]);
      } else {
        await conn.query("UPDATE seller_offers SET status = 'declined' WHERE id = ?", [offerId]);
      }

      await logAuditAction(
        {
          actorUserId: userId,
          actorRole: role,
          action: action.startsWith('accept') ? 'RARE_OFFER_ACCEPTED' : 'RARE_OFFER_DECLINED',
          entityType: 'seller_offer',
          entityId: offerId,
          ipAddress: reqContext.ipAddress,
          details: { requestId: offer.request_id },
        },
        conn
      );
    } else {
      // Seller editing own pending offer terms
      const isOfferOwner = offer.seller_user_id === userId || offer.merchant_owner_id === userId;
      if (role !== 'admin' && !isOfferOwner) {
        throw new AppError('You can only edit your own offers.', 403, 'FORBIDDEN');
      }
      if (offer.status !== 'pending') {
        throw new AppError('Only pending offers can be modified.', 409, 'INVALID_OFFER_STATE');
      }
      const clean = validateOfferPayload({
        price: body.price ?? offer.price,
        availability: body.availability ?? offer.availability,
        deliveryDays: body.deliveryDays ?? offer.delivery_days,
        condition: body.condition ?? offer.condition_notes,
      });
      await conn.query(
        'UPDATE seller_offers SET price = ?, availability = ?, delivery_days = ?, condition_notes = ? WHERE id = ?',
        [clean.price, clean.availability, clean.deliveryDays, clean.conditionNotes, offerId]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const [[updated]] = await pool.query('SELECT * FROM seller_offers WHERE id = ?', [offerId]);
  return mapOffer(updated);
}
