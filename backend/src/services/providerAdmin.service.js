import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { parseJsonArray } from '../utils/geo.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';

const VALID_PROVIDER_STATUSES = new Set(['draft', 'pending', 'approved', 'rejected', 'suspended']);

export async function listProvidersAdmin({ type = 'all', status = '', search = '' } = {}) {
  const result = { garages: [], mechanics: [] };

  if (type === 'all' || type === 'garage') {
    const where = ['1=1'];
    const params = [];
    if (status) {
      where.push('g.verification_status = ?');
      params.push(status);
    }
    if (search) {
      const like = `%${search.trim()}%`;
      where.push('(g.name LIKE ? OR g.city LIKE ? OR g.area LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
      params.push(like, like, like, like, like);
    }

    const [rows] = await pool.query(
      `SELECT g.*, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone,
              (SELECT COUNT(*) FROM garage_services gs WHERE gs.garage_id = g.id) AS services_count,
              (SELECT COUNT(*) FROM garage_mechanic_memberships gmm WHERE gmm.garage_id = g.id AND gmm.status = 'active') AS team_count,
              (SELECT COUNT(*) FROM garage_verification_documents gd WHERE gd.garage_id = g.id) AS docs_count
       FROM garages g
       INNER JOIN users u ON u.id = g.owner_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY FIELD(g.verification_status, 'pending', 'draft', 'rejected', 'suspended', 'approved'), g.created_at DESC`,
      params
    );

    const [docRows] = rows.length
      ? await pool.query(
          `SELECT id, garage_id, doc_type, title, file_mime, status, review_notes, reviewed_at, created_at
           FROM garage_verification_documents ORDER BY created_at DESC`
        )
      : [[]];

    const docsByGarage = new Map();
    for (const d of docRows) {
      if (!docsByGarage.has(d.garage_id)) docsByGarage.set(d.garage_id, []);
      docsByGarage.get(d.garage_id).push({
        id: d.id,
        docType: d.doc_type,
        title: d.title,
        fileMime: d.file_mime,
        status: d.status,
        reviewNotes: d.review_notes,
        reviewedAt: d.reviewed_at,
        createdAt: d.created_at,
        viewPath: `/api/v1/service-network/documents/garage/${d.id}`,
      });
    }

    result.garages = rows.map((g) => ({
      id: g.id,
      name: g.name,
      ownerUserId: g.owner_user_id,
      ownerName: g.owner_name,
      ownerEmail: g.owner_email,
      contactPhone: g.contact_phone,
      address: g.address,
      city: g.city,
      area: g.area,
      verificationStatus: g.verification_status,
      verificationNotes: g.verification_notes,
      verifiedAt: g.verified_at,
      isVerified: g.verification_status === 'approved',
      servicesCount: Number(g.services_count || 0),
      teamCount: Number(g.team_count || 0),
      docsCount: Number(g.docs_count || 0),
      supportedCategories: parseJsonArray(g.supported_categories_json),
      supportedBrands: parseJsonArray(g.supported_brands_json),
      rating: Number(g.reviews_count) > 0 ? Number(g.rating) : 0,
      reviewsCount: Number(g.reviews_count || 0),
      documents: docsByGarage.get(g.id) || [],
      createdAt: g.created_at,
    }));
  }

  if (type === 'all' || type === 'mechanic') {
    const where = ['1=1'];
    const params = [];
    if (status) {
      where.push('m.verification_status = ?');
      params.push(status);
    }
    if (search) {
      const like = `%${search.trim()}%`;
      where.push('(m.full_name LIKE ? OR m.city LIKE ? OR m.area LIKE ? OR u.email LIKE ? OR m.headline LIKE ?)');
      params.push(like, like, like, like, like);
    }

    const [rows] = await pool.query(
      `SELECT m.*, u.email, u.phone AS user_phone,
              (SELECT COUNT(*) FROM mechanic_skills ms WHERE ms.mechanic_id = m.id) AS skills_count,
              (SELECT COUNT(*) FROM mechanic_verification_documents md WHERE md.mechanic_id = m.id) AS docs_count
       FROM mechanics m
       INNER JOIN users u ON u.id = m.user_id
       WHERE ${where.join(' AND ')}
       ORDER BY FIELD(m.verification_status, 'pending', 'draft', 'rejected', 'suspended', 'approved'), m.created_at DESC`,
      params
    );

    const [docRows] = rows.length
      ? await pool.query(
          `SELECT id, mechanic_id, doc_type, title, file_mime, status, review_notes, reviewed_at, created_at
           FROM mechanic_verification_documents ORDER BY created_at DESC`
        )
      : [[]];

    const docsByMech = new Map();
    for (const d of docRows) {
      if (!docsByMech.has(d.mechanic_id)) docsByMech.set(d.mechanic_id, []);
      docsByMech.get(d.mechanic_id).push({
        id: d.id,
        docType: d.doc_type,
        title: d.title,
        fileMime: d.file_mime,
        status: d.status,
        reviewNotes: d.review_notes,
        reviewedAt: d.reviewed_at,
        createdAt: d.created_at,
        viewPath: `/api/v1/service-network/documents/mechanic/${d.id}`,
      });
    }

    result.mechanics = rows.map((m) => ({
      id: m.id,
      userId: m.user_id,
      fullName: m.full_name,
      email: m.email,
      phone: m.phone,
      headline: m.headline,
      experienceYears: Number(m.experience_years || 0),
      city: m.city,
      area: m.area,
      isIndependent: Boolean(m.is_independent),
      isAvailable: Boolean(m.is_available),
      verificationStatus: m.verification_status,
      verificationNotes: m.verification_notes,
      verifiedAt: m.verified_at,
      isVerified: m.verification_status === 'approved',
      skillsCount: Number(m.skills_count || 0),
      docsCount: Number(m.docs_count || 0),
      rating: Number(m.reviews_count) > 0 ? Number(m.rating) : 0,
      reviewsCount: Number(m.reviews_count || 0),
      documents: docsByMech.get(m.id) || [],
      createdAt: m.created_at,
    }));
  }

  return result;
}

export async function updateGarageVerificationAdmin(
  garageId,
  { verificationStatus, notes = '' },
  actorUserId,
  actorRole = 'admin',
  ipAddress = null
) {
  const nextStatus = String(verificationStatus || '').toLowerCase();
  if (!VALID_PROVIDER_STATUSES.has(nextStatus)) {
    throw new AppError('Invalid verification status.', 400, 'VALIDATION_ERROR');
  }

  const [[garage]] = await pool.query('SELECT * FROM garages WHERE id = ? LIMIT 1', [garageId]);
  if (!garage) throw new AppError('Garage not found.', 404, 'GARAGE_NOT_FOUND');

  await pool.query(
    `UPDATE garages
     SET verification_status = ?,
         is_active = CASE WHEN ? = 'approved' THEN 1 WHEN ? = 'suspended' THEN 0 ELSE is_active END,
         verification_notes = ?,
         verified_by = ?,
         verified_at = CASE WHEN ? = 'approved' THEN NOW() ELSE verified_at END
     WHERE id = ?`,
    [
      nextStatus,
      nextStatus,
      nextStatus,
      notes ? String(notes).trim().slice(0, 500) : garage.verification_notes,
      actorUserId,
      nextStatus,
      garageId,
    ]
  );

  if (nextStatus === 'approved') {
    await pool.query('UPDATE users SET is_verified = 1 WHERE id = ?', [garage.owner_user_id]);
  } else if (nextStatus === 'suspended') {
    await pool.query('UPDATE users SET is_verified = 0 WHERE id = ?', [garage.owner_user_id]);
  }

  await createNotification({
    userId: garage.owner_user_id,
    type: 'provider_verification',
    title: `Garage Verification: ${nextStatus.toUpperCase()}`,
    message:
      nextStatus === 'approved'
        ? `Congratulations! "${garage.name}" is now verified and visible on PartsBondhu Garages.`
        : `Verification status for "${garage.name}" changed to ${nextStatus}.${notes ? ` Note: ${notes}` : ''}`,
    linkUrl: '/garage-dashboard',
    referenceType: 'garage',
    referenceId: garageId,
  });

  await logAuditAction({
    actorUserId,
    actorRole,
    action: `PROVIDER_GARAGE_${nextStatus.toUpperCase()}`,
    entityType: 'garage',
    entityId: garageId,
    ipAddress,
    details: { notes },
  });

  return { id: garageId, verificationStatus: nextStatus, isVerified: nextStatus === 'approved' };
}

export async function updateMechanicVerificationAdmin(
  mechanicId,
  { verificationStatus, notes = '' },
  actorUserId,
  actorRole = 'admin',
  ipAddress = null
) {
  const nextStatus = String(verificationStatus || '').toLowerCase();
  if (!VALID_PROVIDER_STATUSES.has(nextStatus)) {
    throw new AppError('Invalid verification status.', 400, 'VALIDATION_ERROR');
  }

  const [[mech]] = await pool.query('SELECT * FROM mechanics WHERE id = ? LIMIT 1', [mechanicId]);
  if (!mech) throw new AppError('Mechanic not found.', 404, 'MECHANIC_NOT_FOUND');

  await pool.query(
    `UPDATE mechanics
     SET verification_status = ?,
         is_available = CASE WHEN ? = 'suspended' THEN 0 ELSE is_available END,
         verification_notes = ?,
         verified_by = ?,
         verified_at = CASE WHEN ? = 'approved' THEN NOW() ELSE verified_at END
     WHERE id = ?`,
    [
      nextStatus,
      nextStatus,
      notes ? String(notes).trim().slice(0, 500) : mech.verification_notes,
      actorUserId,
      nextStatus,
      mechanicId,
    ]
  );

  if (nextStatus === 'approved') {
    await pool.query('UPDATE users SET is_verified = 1 WHERE id = ?', [mech.user_id]);
  } else if (nextStatus === 'suspended') {
    await pool.query('UPDATE users SET is_verified = 0 WHERE id = ?', [mech.user_id]);
  }

  await createNotification({
    userId: mech.user_id,
    type: 'provider_verification',
    title: `Mechanic Verification: ${nextStatus.toUpperCase()}`,
    message:
      nextStatus === 'approved'
        ? `Your Mechanic profile (${mech.full_name}) is now approved and active on PartsBondhu.`
        : `Your Mechanic verification status is now ${nextStatus}.${notes ? ` Note: ${notes}` : ''}`,
    linkUrl: '/mechanic-dashboard',
    referenceType: 'mechanic',
    referenceId: mechanicId,
  });

  await logAuditAction({
    actorUserId,
    actorRole,
    action: `PROVIDER_MECHANIC_${nextStatus.toUpperCase()}`,
    entityType: 'mechanic',
    entityId: mechanicId,
    ipAddress,
    details: { notes },
  });

  return { id: mechanicId, verificationStatus: nextStatus, isVerified: nextStatus === 'approved' };
}

export async function reviewProviderDocumentAdmin(
  kind,
  docId,
  { status, reviewNotes = '' },
  actorUserId,
  actorRole = 'admin',
  ipAddress = null
) {
  if (!['verified', 'rejected'].includes(status)) {
    throw new AppError('Document review status must be verified or rejected.', 400, 'VALIDATION_ERROR');
  }
  const table = kind === 'mechanic' ? 'mechanic_verification_documents' : 'garage_verification_documents';
  const [res] = await pool.query(
    `UPDATE ${table}
     SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = NOW()
     WHERE id = ?`,
    [status, reviewNotes ? String(reviewNotes).trim().slice(0, 300) : null, actorUserId, docId]
  );
  if (res.affectedRows === 0) throw new AppError('Verification document not found.', 404, 'DOCUMENT_NOT_FOUND');

  await logAuditAction({
    actorUserId,
    actorRole,
    action: 'PROVIDER_DOCUMENT_REVIEWED',
    entityType: `${kind}_verification_document`,
    entityId: docId,
    ipAddress,
    details: { status, reviewNotes },
  });

  return { id: docId, kind, status };
}

export async function listServiceBookingsAdmin({ status = '', search = '', limit = 50 } = {}) {
  const where = ['1=1'];
  const params = [];
  if (status) {
    where.push('sb.status = ?');
    params.push(status);
  }
  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(sb.booking_code LIKE ? OR sb.service_name_snapshot LIKE ? OR cu.name LIKE ? OR g.name LIKE ? OR m.full_name LIKE ?)');
    params.push(like, like, like, like, like);
  }
  const [rows] = await pool.query(
    `SELECT sb.id, sb.booking_code, sb.provider_type, sb.service_name_snapshot, sb.status,
            sb.preferred_date, sb.preferred_time_slot, sb.scheduled_date, sb.scheduled_time_slot,
            sb.vehicle_brand, sb.vehicle_model, sb.quoted_price, sb.created_at,
            cu.name AS customer_name, cu.email AS customer_email,
            g.name AS garage_name, m.full_name AS mechanic_name, am.full_name AS assigned_mechanic_name
     FROM service_bookings sb
     INNER JOIN users cu ON cu.id = sb.customer_user_id
     LEFT JOIN garages g ON g.id = sb.garage_id
     LEFT JOIN mechanics m ON m.id = sb.mechanic_id
     LEFT JOIN mechanics am ON am.id = sb.assigned_mechanic_id
     WHERE ${where.join(' AND ')}
     ORDER BY sb.created_at DESC LIMIT ?`,
    [...params, Math.min(200, Number(limit) || 50)]
  );

  return rows.map((r) => ({
    id: r.id,
    bookingCode: r.booking_code,
    providerType: r.provider_type,
    serviceName: r.service_name_snapshot,
    status: r.status,
    customerName: r.customer_name,
    customerEmail: r.customer_email,
    providerName: r.garage_name || r.mechanic_name,
    assignedMechanicName: r.assigned_mechanic_name,
    vehicle: `${r.vehicle_brand} ${r.vehicle_model}`,
    scheduledDate: r.scheduled_date || r.preferred_date,
    scheduledTimeSlot: r.scheduled_time_slot || r.preferred_time_slot,
    quotedPrice: r.quoted_price !== null ? Number(r.quoted_price) : null,
    createdAt: r.created_at,
  }));
}
