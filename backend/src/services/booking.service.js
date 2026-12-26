import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { parseJsonArray } from '../utils/geo.js';
import { validateUploadedImageContent } from '../utils/fileSecurity.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';

const ACTIVE_CONFLICT_STATUSES = ['accepted', 'confirmed', 'in_progress'];

const ALLOWED_TRANSITIONS = {
  pending: new Set(['accepted', 'rejected', 'reschedule_requested', 'confirmed', 'cancelled']),
  accepted: new Set(['confirmed', 'reschedule_requested', 'in_progress', 'cancelled']),
  reschedule_requested: new Set(['confirmed', 'accepted', 'rejected', 'cancelled']),
  confirmed: new Set(['in_progress', 'reschedule_requested', 'cancelled']),
  in_progress: new Set(['completed', 'cancelled']),
  completed: new Set([]),
  rejected: new Set([]),
  cancelled: new Set([]),
};

function getDhakaTodayIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
}

function toIsoDateOnly(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(val);
  }
  const s = String(val).trim();
  const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

function isValidCalendarDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isValidTimePart(part) {
  const m = String(part || '').trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!m) return false;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  const ampm = m[3];
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || mm < 0 || mm > 59) return false;
  if (ampm) return hh >= 1 && hh <= 12;
  return hh >= 0 && hh <= 23;
}

function isValidTimeSlot(slot) {
  const raw = String(slot || '').trim();
  if (!raw || raw.length > 32) return false;
  const parts = raw.split('-').map((p) => p.trim());
  if (parts.length > 2) return false;
  return parts.every(isValidTimePart);
}

function validateScheduleSlot({ date, timeSlot, requireFuture = true, currentDate = null, currentSlot = null }) {
  if (!isValidCalendarDate(date)) {
    throw new AppError('Please provide a valid calendar date in YYYY-MM-DD format.', 400, 'INVALID_DATE');
  }
  if (!isValidTimeSlot(timeSlot)) {
    throw new AppError('Please select a valid workshop time slot (e.g. 11:00 AM or 14:00-16:00).', 400, 'INVALID_TIME_SLOT');
  }
  if (requireFuture && date < getDhakaTodayIso()) {
    throw new AppError('Appointment date cannot be in the past.', 400, 'PAST_DATE_NOT_ALLOWED');
  }
  if (
    currentDate &&
    currentSlot &&
    date === currentDate &&
    timeSlot.toLowerCase() === String(currentSlot).trim().toLowerCase()
  ) {
    throw new AppError('Requested reschedule date and time must differ from the current schedule.', 400, 'SAME_SCHEDULE_SLOT');
  }
}

const RESCHEDULE_REJECTED_PREFIX = '[RESCHEDULE_REJECTED]';

function stripRescheduleMarker(note) {
  const s = String(note || '').trim();
  return s.startsWith(RESCHEDULE_REJECTED_PREFIX)
    ? s.slice(RESCHEDULE_REJECTED_PREFIX.length).trim()
    : s;
}

function buildRescheduleMetadata(booking, historyRows) {
  const pairs = [];
  for (let i = 0; i < historyRows.length; i += 1) {
    const ev = historyRows[i];
    if (ev.toStatus !== 'reschedule_requested') continue;
    let resolution = null;
    for (let j = i + 1; j < historyRows.length; j += 1) {
      if (historyRows[j].fromStatus === 'reschedule_requested') {
        resolution = historyRows[j];
        break;
      }
    }
    let state = 'pending';
    if (resolution) {
      const rawNote = String(resolution.note || '');
      if (resolution.toStatus === 'rejected' || rawNote.startsWith(RESCHEDULE_REJECTED_PREFIX)) {
        state = 'rejected';
      } else if (['confirmed', 'accepted'].includes(resolution.toStatus)) {
        state = 'accepted';
      } else if (resolution.toStatus === 'cancelled') {
        state = 'cancelled';
      }
    }
    pairs.push({
      id: ev.id,
      state,
      initiatorRole: ev.actorRole || 'customer',
      initiatorName: ev.actorName || null,
      previousStatus: ev.fromStatus || 'pending',
      reason: ev.note || '',
      requestedAt: ev.createdAt,
      resolvedByRole: resolution?.actorRole || null,
      resolvedByName: resolution?.actorName || null,
      decisionNote: resolution ? stripRescheduleMarker(resolution.note) : '',
      resolvedAt: resolution?.createdAt || null,
    });
  }

  let rescheduleInfo = null;
  if (pairs.length > 0) {
    const latest = pairs[pairs.length - 1];
    rescheduleInfo = {
      ...latest,
      requestedDate: booking.proposedDate,
      requestedTimeSlot: booking.proposedTimeSlot,
      originalDate: booking.preferredDate,
      originalTimeSlot: booking.preferredTimeSlot,
      activeScheduledDate: booking.scheduledDate || booking.preferredDate,
      activeScheduledTimeSlot: booking.scheduledTimeSlot || booking.preferredTimeSlot,
    };
  } else if (booking.status === 'reschedule_requested') {
    rescheduleInfo = {
      state: 'pending',
      initiatorRole: 'customer',
      previousStatus: 'pending',
      reason: '',
      requestedDate: booking.proposedDate,
      requestedTimeSlot: booking.proposedTimeSlot,
      originalDate: booking.preferredDate,
      originalTimeSlot: booking.preferredTimeSlot,
      activeScheduledDate: booking.scheduledDate || booking.preferredDate,
      activeScheduledTimeSlot: booking.scheduledTimeSlot || booking.preferredTimeSlot,
    };
  }

  return { rescheduleInfo, rescheduleRequests: pairs };
}

function mapBookingRow(r) {
  return {
    id: r.id,
    bookingCode: r.booking_code,
    customerUserId: r.customer_user_id,
    customerName: r.customer_name || undefined,
    customerPhone: r.customer_phone || undefined,
    providerType: r.provider_type,
    garageId: r.garage_id,
    garageName: r.garage_name || undefined,
    garageCity: r.garage_city || undefined,
    garageArea: r.garage_area || undefined,
    garagePhone: r.garage_phone || undefined,
    mechanicId: r.mechanic_id,
    mechanicName: r.mechanic_name || undefined,
    mechanicPhone: r.mechanic_phone || undefined,
    assignedMechanicId: r.assigned_mechanic_id,
    assignedMechanicName: r.assigned_mechanic_name || undefined,
    garageServiceId: r.garage_service_id,
    mechanicSkillId: r.mechanic_skill_id,
    serviceName: r.service_name_snapshot,
    pricingType: r.pricing_type_snapshot,
    quotedPrice: r.quoted_price !== null && r.quoted_price !== undefined ? Number(r.quoted_price) : null,
    customerVehicleId: r.customer_vehicle_id,
    vehicleType: r.vehicle_type,
    vehicleBrand: r.vehicle_brand,
    vehicleModel: r.vehicle_model,
    vehicleYear: r.vehicle_year ? Number(r.vehicle_year) : null,
    vehicleRegNo: r.vehicle_reg_no || '',
    problemDescription: r.problem_description,
    problemPhotos: parseJsonArray(r.problem_photos_json),
    serviceLocation: r.service_location || '',
    preferredDate: toIsoDateOnly(r.preferred_date) || null,
    preferredTimeSlot: r.preferred_time_slot,
    proposedDate: toIsoDateOnly(r.proposed_date) || null,
    proposedTimeSlot: r.proposed_time_slot,
    scheduledDate: toIsoDateOnly(r.scheduled_date) || null,
    scheduledTimeSlot: r.scheduled_time_slot,
    status: r.status,
    cancellationReason: r.cancellation_reason || null,
    completedAt: r.completed_at,
    hasReview: Boolean(r.has_review),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function assertNoSlotConflictTx(
  conn,
  { bookingId = null, mechanicId = null, garageId = null, date, timeSlot }
) {
  if (!date || !timeSlot) return;

  if (mechanicId) {
    const [conflicts] = await conn.query(
      `SELECT id, booking_code
       FROM service_bookings
       WHERE status IN ('accepted', 'confirmed', 'in_progress')
         AND scheduled_date = ?
         AND scheduled_time_slot = ?
         AND (mechanic_id = ? OR assigned_mechanic_id = ?)
         ${bookingId ? 'AND id != ?' : ''}
       LIMIT 1 FOR UPDATE`,
      bookingId ? [date, timeSlot, mechanicId, mechanicId, bookingId] : [date, timeSlot, mechanicId, mechanicId]
    );
    if (conflicts.length > 0) {
      throw new AppError(
        `Time slot ${date} (${timeSlot}) is already reserved by booking ${conflicts[0].booking_code}. Choose an alternative slot.`,
        409,
        'BOOKING_SLOT_CONFLICT'
      );
    }
  } else if (garageId) {
    // When confirming a garage booking without an individual mechanic assigned, prevent duplicate unassigned bay conflict
    const [conflicts] = await conn.query(
      `SELECT id, booking_code
       FROM service_bookings
       WHERE status IN ('accepted', 'confirmed', 'in_progress')
         AND garage_id = ?
         AND assigned_mechanic_id IS NULL
         AND scheduled_date = ?
         AND scheduled_time_slot = ?
         ${bookingId ? 'AND id != ?' : ''}
       LIMIT 1 FOR UPDATE`,
      bookingId ? [garageId, date, timeSlot, bookingId] : [garageId, date, timeSlot]
    );
    if (conflicts.length > 0) {
      throw new AppError(
        `Garage slot ${date} (${timeSlot}) already has an active unassigned booking (${conflicts[0].booking_code}). Assign a team mechanic or propose a different time.`,
        409,
        'BOOKING_SLOT_CONFLICT'
      );
    }
  }
}

export async function createServiceBooking(customerUserId, body = {}, photoFiles = [], ipAddress = null) {
  const providerType = body.providerType === 'mechanic' ? 'mechanic' : 'garage';
  const preferredDate = String(body.preferredDate || '').trim();
  const preferredTimeSlot = String(body.preferredTimeSlot || '').trim();
  const problemDescription = String(body.problemDescription || '').trim();

  validateScheduleSlot({ date: preferredDate, timeSlot: preferredTimeSlot, requireFuture: true });

  if (problemDescription.length < 8) {
    throw new AppError(
      'Detailed vehicle problem description (minimum 8 characters) is required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  // Validate uploaded problem photos if any
  const uploadedPhotoUrls = [];
  for (const f of photoFiles || []) {
    await validateUploadedImageContent(f, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
    uploadedPhotoUrls.push(`/uploads/providers/${f.filename}`);
  }

  const conn = await pool.getConnection();
  let createdBookingId = null;
  let notifyUserId = null;
  let providerLabel = '';

  try {
    await conn.beginTransaction();

    let garageId = null;
    let mechanicId = null;
    let garageServiceId = null;
    let mechanicSkillId = null;
    let serviceNameSnapshot = String(body.serviceName || '').trim();
    let pricingTypeSnapshot = 'quotation';
    let quotedPrice = null;

    if (providerType === 'garage') {
      const [[garage]] = await conn.query(
        'SELECT * FROM garages WHERE id = ? AND is_active = 1 LIMIT 1',
        [body.garageId]
      );
      if (!garage || garage.verification_status !== 'approved') {
        throw new AppError('Only verified, approved garages can accept bookings.', 400, 'PROVIDER_NOT_VERIFIED');
      }
      garageId = garage.id;
      notifyUserId = garage.owner_user_id;
      providerLabel = garage.name;

      if (body.garageServiceId) {
        const [[gsvc]] = await conn.query(
          'SELECT * FROM garage_services WHERE id = ? AND garage_id = ? AND is_available = 1 LIMIT 1',
          [body.garageServiceId, garage.id]
        );
        if (!gsvc) throw new AppError('Selected garage service is unavailable.', 400, 'SERVICE_UNAVAILABLE');
        garageServiceId = gsvc.id;
        serviceNameSnapshot = gsvc.service_name;
        pricingTypeSnapshot = gsvc.pricing_type;
        quotedPrice = gsvc.price !== null ? Number(gsvc.price) : null;
      } else if (!serviceNameSnapshot) {
        serviceNameSnapshot = 'General Workshop Inspection';
      }
    } else {
      const [[mech]] = await conn.query('SELECT * FROM mechanics WHERE id = ? LIMIT 1', [body.mechanicId]);
      if (!mech || mech.verification_status !== 'approved') {
        throw new AppError('Only verified mechanics can accept direct bookings.', 400, 'PROVIDER_NOT_VERIFIED');
      }
      if (!mech.is_available) {
        throw new AppError('This mechanic is currently marked unavailable for new bookings.', 400, 'PROVIDER_UNAVAILABLE');
      }
      mechanicId = mech.id;
      notifyUserId = mech.user_id;
      providerLabel = mech.full_name;

      if (body.mechanicSkillId) {
        const [[ms]] = await conn.query(
          'SELECT * FROM mechanic_skills WHERE id = ? AND mechanic_id = ? LIMIT 1',
          [body.mechanicSkillId, mech.id]
        );
        if (!ms) throw new AppError('Selected mechanic service skill was not found.', 400, 'SKILL_NOT_FOUND');
        mechanicSkillId = ms.id;
        serviceNameSnapshot = ms.skill_name;
        pricingTypeSnapshot = ms.pricing_type;
        quotedPrice = ms.base_fee !== null ? Number(ms.base_fee) : null;
      } else if (!serviceNameSnapshot) {
        serviceNameSnapshot = 'General Diagnostic & Repair Consultation';
      }
    }

    // Resolve saved vehicle OR manual vehicle entry
    let customerVehicleId = null;
    let vehicleType = String(body.vehicleType || '').trim();
    let vehicleBrand = String(body.vehicleBrand || '').trim();
    let vehicleModel = String(body.vehicleModel || '').trim();
    let vehicleYear = body.vehicleYear ? Number(body.vehicleYear) : null;
    let vehicleRegNo = body.vehicleRegNo ? String(body.vehicleRegNo).trim().slice(0, 64) : null;

    if (body.customerVehicleId) {
      const [[veh]] = await conn.query(
        'SELECT * FROM customer_vehicles WHERE id = ? AND user_id = ? LIMIT 1',
        [body.customerVehicleId, customerUserId]
      );
      if (!veh) throw new AppError('Selected saved vehicle not found.', 404, 'VEHICLE_NOT_FOUND');
      customerVehicleId = veh.id;
      vehicleType = vehicleType || veh.machine_category_id || 'motorcycles';
      vehicleBrand = vehicleBrand || veh.brand_name;
      vehicleModel = vehicleModel || veh.model_name;
      vehicleYear = vehicleYear || veh.vehicle_year;
      vehicleRegNo = vehicleRegNo || veh.registration_no;
    }

    if (!vehicleType || !vehicleBrand || !vehicleModel) {
      throw new AppError('Vehicle type, brand, and model are required.', 400, 'VALIDATION_ERROR');
    }

    // Check slot conflict before inserting
    await assertNoSlotConflictTx(conn, {
      mechanicId,
      garageId,
      date: preferredDate,
      timeSlot: preferredTimeSlot,
    });

    createdBookingId = `BK-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const bookingCode = `PB-SRV-${Date.now().toString().slice(-5)}${crypto.randomInt(10, 99)}`;

    await conn.query(
      `INSERT INTO service_bookings
        (id, booking_code, customer_user_id, provider_type, garage_id, mechanic_id, garage_service_id, mechanic_skill_id,
         service_name_snapshot, pricing_type_snapshot, quoted_price, customer_vehicle_id, vehicle_type, vehicle_brand,
         vehicle_model, vehicle_year, vehicle_reg_no, problem_description, problem_photos_json, service_location,
         preferred_date, preferred_time_slot, scheduled_date, scheduled_time_slot, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        createdBookingId,
        bookingCode,
        customerUserId,
        providerType,
        garageId,
        mechanicId,
        garageServiceId,
        mechanicSkillId,
        serviceNameSnapshot,
        pricingTypeSnapshot,
        quotedPrice,
        customerVehicleId,
        vehicleType,
        vehicleBrand,
        vehicleModel,
        Number.isFinite(vehicleYear) ? vehicleYear : null,
        vehicleRegNo,
        problemDescription,
        JSON.stringify(uploadedPhotoUrls),
        body.serviceLocation ? String(body.serviceLocation).trim().slice(0, 255) : null,
        preferredDate,
        preferredTimeSlot,
        preferredDate,
        preferredTimeSlot,
      ]
    );

    await conn.query(
      `INSERT INTO service_booking_status_history (booking_id, from_status, to_status, actor_user_id, actor_role, note)
       VALUES (?, NULL, 'pending', ?, 'customer', ?)`,
      [createdBookingId, customerUserId, `Booking submitted for ${serviceNameSnapshot} on ${preferredDate} (${preferredTimeSlot}).`]
    );

    await logAuditAction(
      {
        actorUserId: customerUserId,
        actorRole: 'customer',
        action: 'SERVICE_BOOKING_CREATED',
        entityType: 'service_booking',
        entityId: createdBookingId,
        ipAddress,
        details: { providerType, garageId, mechanicId, preferredDate, preferredTimeSlot },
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

  if (notifyUserId) {
    await createNotification({
      userId: notifyUserId,
      type: 'booking_update',
      title: `New Service Booking Request`,
      message: `A customer requested service at ${providerLabel} for ${preferredDate} (${preferredTimeSlot}).`,
      linkUrl: providerType === 'garage' ? '/garage-dashboard?tab=bookings' : '/mechanic-dashboard?tab=bookings',
      referenceType: 'service_booking',
      referenceId: createdBookingId,
    });
  }

  return getBookingDetailForActor(createdBookingId, { id: customerUserId, role: 'customer' });
}

async function fetchBookingsBase(whereClause, params) {
  const [rows] = await pool.query(
    `SELECT sb.*,
            cu.name AS customer_name, cu.phone AS customer_phone,
            g.name AS garage_name, g.city AS garage_city, g.area AS garage_area, g.contact_phone AS garage_phone,
            m.full_name AS mechanic_name, m.phone AS mechanic_phone,
            am.full_name AS assigned_mechanic_name,
            EXISTS(SELECT 1 FROM provider_reviews pr WHERE pr.booking_id = sb.id) AS has_review
     FROM service_bookings sb
     INNER JOIN users cu ON cu.id = sb.customer_user_id
     LEFT JOIN garages g ON g.id = sb.garage_id
     LEFT JOIN mechanics m ON m.id = sb.mechanic_id
     LEFT JOIN mechanics am ON am.id = sb.assigned_mechanic_id
     WHERE ${whereClause}
     ORDER BY sb.created_at DESC`,
    params
  );
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(', ');
  const [histRows] = await pool.query(
    `SELECT sbh.*, u.name AS actor_name
     FROM service_booking_status_history sbh
     LEFT JOIN users u ON u.id = sbh.actor_user_id
     WHERE sbh.booking_id IN (${placeholders})
     ORDER BY sbh.created_at ASC, sbh.id ASC`,
    ids
  );

  const histByBooking = new Map();
  for (const h of histRows) {
    if (!histByBooking.has(h.booking_id)) histByBooking.set(h.booking_id, []);
    histByBooking.get(h.booking_id).push({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      actorRole: h.actor_role,
      actorName: h.actor_name,
      note: h.note,
      createdAt: h.created_at,
    });
  }

  return rows.map((r) => {
    const mapped = mapBookingRow(r);
    const bookingHist = histByBooking.get(r.id) || [];
    const { rescheduleInfo, rescheduleRequests } = buildRescheduleMetadata(mapped, bookingHist);
    return {
      ...mapped,
      history: bookingHist,
      rescheduleInfo,
      rescheduleRequests,
    };
  });
}

export async function listCustomerBookings(userId) {
  return fetchBookingsBase('sb.customer_user_id = ?', [userId]);
}

export async function listGarageOwnerBookings(ownerUserId) {
  return fetchBookingsBase('g.owner_user_id = ?', [ownerUserId]);
}

export async function listMechanicBookings(userId) {
  return fetchBookingsBase('(m.user_id = ? OR am.user_id = ?)', [userId, userId]);
}

export async function getBookingDetailForActor(bookingId, actorUser) {
  const items = await fetchBookingsBase('sb.id = ? OR sb.booking_code = ?', [bookingId, bookingId]);
  if (items.length === 0) throw new AppError('Service booking not found.', 404, 'BOOKING_NOT_FOUND');

  const booking = items[0];
  const isAdmin = ['admin', 'super_admin'].includes(actorUser.role);
  const isCustomer = booking.customerUserId === actorUser.id;

  let isProvider = false;
  if (!isAdmin && !isCustomer) {
    if (booking.garageId) {
      const [[g]] = await pool.query('SELECT id FROM garages WHERE id = ? AND owner_user_id = ? LIMIT 1', [
        booking.garageId,
        actorUser.id,
      ]);
      if (g) isProvider = true;
    }
    if (!isProvider && (booking.mechanicId || booking.assignedMechanicId)) {
      const [[m]] = await pool.query(
        'SELECT id FROM mechanics WHERE user_id = ? AND (id = ? OR id = ?) LIMIT 1',
        [actorUser.id, booking.mechanicId || '', booking.assignedMechanicId || '']
      );
      if (m) isProvider = true;
    }
  }

  if (!isAdmin && !isCustomer && !isProvider) {
    throw new AppError('You do not have permission to view this booking.', 403, 'FORBIDDEN');
  }

  const [history] = await pool.query(
    `SELECT sbh.*, u.name AS actor_name
     FROM service_booking_status_history sbh
     LEFT JOIN users u ON u.id = sbh.actor_user_id
     WHERE sbh.booking_id = ? ORDER BY sbh.created_at ASC, sbh.id ASC`,
    [booking.id]
  );

  return {
    booking,
    history: history.map((h) => ({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      actorRole: h.actor_role,
      actorName: h.actor_name,
      note: h.note,
      createdAt: h.created_at,
    })),
  };
}

export async function transitionServiceBooking(bookingId, actorUser, body = {}, ipAddress = null) {
  const nextStatus = String(body.status || '').trim();
  const note = body.note ? String(body.note).trim().slice(0, 300) : '';
  const conn = await pool.getConnection();

  let customerNotifyId = null;
  let providerNotifyIds = [];
  let bookingCode = '';
  let previousStatus = '';
  let targetMechanicName = null;

  try {
    await conn.beginTransaction();

    const [[row]] = await conn.query(
      `SELECT sb.*,
              g.owner_user_id AS garage_owner_user_id,
              m.user_id AS mechanic_user_id,
              am.user_id AS assigned_mechanic_user_id
       FROM service_bookings sb
       LEFT JOIN garages g ON g.id = sb.garage_id
       LEFT JOIN mechanics m ON m.id = sb.mechanic_id
       LEFT JOIN mechanics am ON am.id = sb.assigned_mechanic_id
       WHERE sb.id = ? LIMIT 1 FOR UPDATE`,
      [bookingId]
    );
    if (!row) throw new AppError('Service booking not found.', 404, 'BOOKING_NOT_FOUND');

    bookingCode = row.booking_code;
    previousStatus = row.status;
    customerNotifyId = row.customer_user_id;

    const isCustomer = row.customer_user_id === actorUser.id;
    const isGarageOwner = row.garage_owner_user_id === actorUser.id;
    const isDirectMechanic = row.mechanic_user_id === actorUser.id;
    const isAssignedMechanic = row.assigned_mechanic_user_id === actorUser.id;
    const isAdmin = ['admin', 'super_admin'].includes(actorUser.role);

    if (!isCustomer && !isGarageOwner && !isDirectMechanic && !isAssignedMechanic && !isAdmin) {
      throw new AppError('Unauthorized to modify this service booking.', 403, 'FORBIDDEN');
    }

    if (nextStatus === 'reschedule_requested' && row.status === 'reschedule_requested') {
      throw new AppError(
        'A reschedule request is already pending decision on this booking.',
        409,
        'DUPLICATE_RESCHEDULE_REQUEST'
      );
    }

    // Enforce state transitions cleanly (or allow assigned mechanic update while staying in status)
    if (nextStatus && nextStatus !== row.status) {
      const allowedNext = ALLOWED_TRANSITIONS[row.status];
      if (!allowedNext || !allowedNext.has(nextStatus)) {
        throw new AppError(
          `Invalid booking transition from "${row.status}" to "${nextStatus}".`,
          400,
          'INVALID_STATUS_TRANSITION'
        );
      }
    }

    let pendingReschedReq = null;
    if (row.status === 'reschedule_requested') {
      const [[latestReq]] = await conn.query(
        `SELECT from_status, actor_user_id, actor_role, note
         FROM service_booking_status_history
         WHERE booking_id = ? AND to_status = 'reschedule_requested'
         ORDER BY id DESC LIMIT 1`,
        [row.id]
      );
      pendingReschedReq = latestReq || null;
    }

    const rescheduleInitiatorRole = pendingReschedReq?.actor_role || 'customer';
    const isCustomerReschedule = row.status === 'reschedule_requested' && rescheduleInitiatorRole === 'customer';

    // Role-level authorization over actions
    if (isCustomer && !isAdmin) {
      if (nextStatus && !['cancelled', 'confirmed', 'rejected', 'reschedule_requested'].includes(nextStatus)) {
        throw new AppError(
          'Customers can only confirm proposed times, request reschedule, or cancel bookings.',
          403,
          'FORBIDDEN_CUSTOMER_ACTION'
        );
      }
      if (nextStatus === 'confirmed' && !['reschedule_requested', 'accepted'].includes(row.status)) {
        throw new AppError('Only accepted or rescheduled bookings can be confirmed by the customer.', 400, 'INVALID_STATUS_TRANSITION');
      }
      if (isCustomerReschedule && nextStatus === 'confirmed') {
        throw new AppError(
          'Waiting for garage or mechanic approval on your reschedule request.',
          403,
          'FORBIDDEN_SELF_APPROVAL'
        );
      }
      if (nextStatus === 'rejected' && !(row.status === 'reschedule_requested' && !isCustomerReschedule && Boolean(body.keepOriginalSchedule))) {
        throw new AppError(
          'Customers cannot reject bookings directly; cancel or decline the proposed reschedule instead.',
          403,
          'FORBIDDEN_CUSTOMER_ACTION'
        );
      }
    } else if (!isAdmin && row.status === 'reschedule_requested' && !isCustomerReschedule && ['confirmed', 'accepted'].includes(nextStatus)) {
      throw new AppError(
        'Cannot self-approve your own schedule proposal; customer confirmation is required.',
        403,
        'FORBIDDEN_SELF_APPROVAL'
      );
    }

    if (['accepted', 'rejected', 'in_progress', 'completed'].includes(nextStatus) && !isGarageOwner && !isDirectMechanic && !isAssignedMechanic && !isAdmin) {
      if (!(isCustomer && nextStatus === 'rejected' && row.status === 'reschedule_requested' && !isCustomerReschedule && Boolean(body.keepOriginalSchedule))) {
        throw new AppError('Only the assigned provider can perform this booking transition.', 403, 'FORBIDDEN');
      }
    }

    // Handle optional mechanic assignment by garage owner
    let nextAssignedMechanicId = row.assigned_mechanic_id;
    let newAssignedMechanicUserId = null;
    if (body.assignedMechanicId !== undefined && (isGarageOwner || isAdmin)) {
      if (body.assignedMechanicId) {
        const [[mem]] = await conn.query(
          `SELECT m.id, m.user_id, m.full_name
           FROM garage_mechanic_memberships gmm
           INNER JOIN mechanics m ON m.id = gmm.mechanic_id
           WHERE gmm.garage_id = ? AND gmm.mechanic_id = ? AND gmm.status = 'active' LIMIT 1`,
          [row.garage_id, body.assignedMechanicId]
        );
        if (!mem) {
          throw new AppError('Assigned mechanic must be an active member of this garage.', 400, 'INVALID_MECHANIC_ASSIGNMENT');
        }
        nextAssignedMechanicId = mem.id;
        newAssignedMechanicUserId = mem.user_id;
        targetMechanicName = mem.full_name;
      } else {
        nextAssignedMechanicId = null;
      }
    }

    let nextProposedDate = row.proposed_date;
    let nextProposedSlot = row.proposed_time_slot;
    let nextScheduledDate = row.scheduled_date || row.preferred_date;
    let nextScheduledSlot = row.scheduled_time_slot || row.preferred_time_slot;
    let effectiveStatus = nextStatus || row.status;
    let rescheduleDecisionTag = null;

    if (effectiveStatus === 'reschedule_requested') {
      const pDate = String(body.proposedDate || '').trim();
      const pSlot = String(body.proposedTimeSlot || '').trim();
      validateScheduleSlot({
        date: pDate,
        timeSlot: pSlot,
        requireFuture: true,
        currentDate: toIsoDateOnly(nextScheduledDate),
        currentSlot: nextScheduledSlot,
      });
      await assertNoSlotConflictTx(conn, {
        bookingId: row.id,
        mechanicId: nextAssignedMechanicId || row.mechanic_id,
        garageId: row.garage_id,
        date: pDate,
        timeSlot: pSlot,
      });
      nextProposedDate = pDate;
      nextProposedSlot = pSlot;
    }

    if (
      row.status === 'reschedule_requested' &&
      ['confirmed', 'accepted'].includes(effectiveStatus) &&
      row.proposed_date &&
      row.proposed_time_slot
    ) {
      nextScheduledDate = row.proposed_date;
      nextScheduledSlot = row.proposed_time_slot;
      rescheduleDecisionTag = 'accepted';
    } else if (row.status === 'reschedule_requested' && nextStatus === 'rejected') {
      rescheduleDecisionTag = 'rejected';
      if (body.keepOriginalSchedule) {
        const prev = pendingReschedReq?.from_status;
        effectiveStatus = ['pending', 'accepted', 'confirmed'].includes(prev) ? prev : 'confirmed';
      }
    }

    // Check slot conflict when locking in an active/assigned booking or confirming rescheduled slot
    if (ACTIVE_CONFLICT_STATUSES.includes(effectiveStatus)) {
      await assertNoSlotConflictTx(conn, {
        bookingId: row.id,
        mechanicId: nextAssignedMechanicId || row.mechanic_id,
        garageId: row.garage_id,
        date: toIsoDateOnly(nextScheduledDate),
        timeSlot: nextScheduledSlot,
      });
    }

    const quotedPrice =
      body.quotedPrice !== undefined && body.quotedPrice !== null && body.quotedPrice !== '' && (isGarageOwner || isDirectMechanic || isAdmin)
        ? Number(body.quotedPrice)
        : row.quoted_price;

    await conn.query(
      `UPDATE service_bookings
       SET status = ?,
           assigned_mechanic_id = ?,
           quoted_price = ?,
           proposed_date = ?,
           proposed_time_slot = ?,
           scheduled_date = ?,
           scheduled_time_slot = ?,
           cancellation_reason = ?,
           cancelled_by_user_id = ?,
           completed_at = CASE WHEN ? = 'completed' THEN NOW() ELSE completed_at END
       WHERE id = ?`,
      [
        effectiveStatus,
        nextAssignedMechanicId,
        quotedPrice,
        nextProposedDate,
        nextProposedSlot,
        nextScheduledDate,
        nextScheduledSlot,
        (effectiveStatus === 'cancelled' || effectiveStatus === 'rejected') && !body.keepOriginalSchedule
          ? String(body.reason || note || 'Updated via workflow').slice(0, 255)
          : row.cancellation_reason,
        effectiveStatus === 'cancelled' ? actorUser.id : row.cancelled_by_user_id,
        effectiveStatus,
        row.id,
      ]
    );

    const historyNote =
      rescheduleDecisionTag === 'rejected'
        ? `${RESCHEDULE_REJECTED_PREFIX} ${note || body.reason || 'Requested reschedule declined; original schedule retained.'}`
        : rescheduleDecisionTag === 'accepted'
          ? note || `Reschedule accepted for ${toIsoDateOnly(nextScheduledDate)} (${nextScheduledSlot}).`
          : note ||
            (targetMechanicName ? `Assigned mechanic: ${targetMechanicName}. ` : '') +
              (effectiveStatus === 'reschedule_requested'
                ? `Requested reschedule to ${nextProposedDate} (${nextProposedSlot}).`
                : `Status updated to ${effectiveStatus}.`);

    await conn.query(
      `INSERT INTO service_booking_status_history (booking_id, from_status, to_status, actor_user_id, actor_role, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [row.id, row.status, effectiveStatus, actorUser.id, actorUser.role, historyNote.slice(0, 300)]
    );

    await logAuditAction(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: `BOOKING_${effectiveStatus.toUpperCase()}`,
        entityType: 'service_booking',
        entityId: row.id,
        ipAddress,
        details: { fromStatus: row.status, toStatus: effectiveStatus, assignedMechanicId: nextAssignedMechanicId },
      },
      conn
    );

    if (row.garage_owner_user_id && row.garage_owner_user_id !== actorUser.id) {
      providerNotifyIds.push({ userId: row.garage_owner_user_id, link: '/garage-dashboard?tab=bookings' });
    }
    if (row.mechanic_user_id && row.mechanic_user_id !== actorUser.id) {
      providerNotifyIds.push({ userId: row.mechanic_user_id, link: '/mechanic-dashboard?tab=bookings' });
    }
    if (newAssignedMechanicUserId && newAssignedMechanicUserId !== actorUser.id) {
      providerNotifyIds.push({ userId: newAssignedMechanicUserId, link: '/mechanic-dashboard?tab=bookings' });
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // Send notifications cleanly after commit
  const effectiveLabel = (body.status || previousStatus).replace(/_/g, ' ');
  if (customerNotifyId && customerNotifyId !== actorUser.id) {
    const custMessage = body.proposedDate
      ? `Provider proposed an alternative schedule (${body.proposedDate} at ${body.proposedTimeSlot}). Confirm from your dashboard.`
      : previousStatus === 'reschedule_requested' && body.status === 'rejected' && body.keepOriginalSchedule
        ? `Your reschedule request on booking #${bookingCode} was declined. Original appointment schedule remains active.`
        : previousStatus === 'reschedule_requested' && ['confirmed', 'accepted'].includes(body.status)
          ? `Your reschedule request on booking #${bookingCode} was approved by the garage!`
          : `Your service booking #${bookingCode} status is now "${effectiveLabel}".`;
    await createNotification({
      userId: customerNotifyId,
      type: 'booking_update',
      title: `Booking #${bookingCode}: ${effectiveLabel}`,
      message: custMessage,
      linkUrl: '/customer-dashboard?tab=bookings',
      referenceType: 'service_booking',
      referenceId: bookingId,
    });
  }
  for (const target of providerNotifyIds) {
    await createNotification({
      userId: target.userId,
      type: 'booking_update',
      title: `Service Booking #${bookingCode}: ${effectiveLabel}`,
      message:
        actorUser.role === 'customer' && body.status === 'reschedule_requested'
          ? `Customer requested reschedule to ${body.proposedDate} (${body.proposedTimeSlot}) on booking #${bookingCode}.`
          : targetMechanicName
            ? `Mechanic ${targetMechanicName} assigned to booking #${bookingCode}.`
            : `Booking #${bookingCode} updated to "${effectiveLabel}".`,
      linkUrl: target.link,
      referenceType: 'service_booking',
      referenceId: bookingId,
    });
  }

  return getBookingDetailForActor(bookingId, actorUser);
}

export async function submitProviderReview(customerUserId, bookingId, { rating, comment = '' }) {
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    throw new AppError('Rating must be an integer between 1 and 5.', 400, 'VALIDATION_ERROR');
  }

  const [[booking]] = await pool.query(
    'SELECT * FROM service_bookings WHERE id = ? AND customer_user_id = ? LIMIT 1',
    [bookingId, customerUserId]
  );
  if (!booking) throw new AppError('Booking not found or unauthorized.', 404, 'BOOKING_NOT_FOUND');
  if (booking.status !== 'completed') {
    throw new AppError('You can only review a completed service booking.', 400, 'BOOKING_NOT_COMPLETED');
  }

  const [[dup]] = await pool.query('SELECT id FROM provider_reviews WHERE booking_id = ? LIMIT 1', [booking.id]);
  if (dup) throw new AppError('You have already reviewed this service booking.', 409, 'REVIEW_EXISTS');

  const mechTargetId = booking.assigned_mechanic_id || booking.mechanic_id || null;
  await pool.query(
    `INSERT INTO provider_reviews (booking_id, customer_user_id, garage_id, mechanic_id, rating, comment, status)
     VALUES (?, ?, ?, ?, ?, ?, 'published')`,
    [booking.id, customerUserId, booking.garage_id || null, mechTargetId, numRating, String(comment || '').trim() || null]
  );

  // Recalculate true rating solely from published provider_reviews rows
  if (booking.garage_id) {
    await pool.query(
      `UPDATE garages
       SET rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM provider_reviews WHERE garage_id = ? AND status = 'published'), 0.00),
           reviews_count = (SELECT COUNT(*) FROM provider_reviews WHERE garage_id = ? AND status = 'published')
       WHERE id = ?`,
      [booking.garage_id, booking.garage_id, booking.garage_id]
    );
  }
  if (mechTargetId) {
    await pool.query(
      `UPDATE mechanics
       SET rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM provider_reviews WHERE mechanic_id = ? AND status = 'published'), 0.00),
           reviews_count = (SELECT COUNT(*) FROM provider_reviews WHERE mechanic_id = ? AND status = 'published')
       WHERE id = ?`,
      [mechTargetId, mechTargetId, mechTargetId]
    );
  }

  return getBookingDetailForActor(booking.id, { id: customerUserId, role: 'customer' });
}
