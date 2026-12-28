import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { validateBangladeshiPhone } from '../utils/phoneValidation.js';
import { haversineKm, normalizeStringArray, parseJsonArray } from '../utils/geo.js';
import { safeDeleteLocalUpload, validateUploadedImageContent } from '../utils/fileSecurity.js';
import { uploadPath } from '../middleware/upload.middleware.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function isDemoMechanicRow(row) {
  const id = String(row.id || '');
  const headline = String(row.headline || '');
  const bio = String(row.bio || '');
  return (
    id.startsWith('demo-bd-') ||
    /\[DEMO\]|DEMO\/SAMPLE/i.test(headline) ||
    /DEMO\/SAMPLE/i.test(bio)
  );
}

function mapPublicMechanic(row, userGeo = null) {
  const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
  const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
  const distanceKm = userGeo && lat !== null && lng !== null ? haversineKm(userGeo.lat, userGeo.lng, lat, lng) : null;
  const reviewsCount = Number(row.reviews_count || 0);
  const isDemo = isDemoMechanicRow(row);

  return {
    id: row.id,
    fullName: row.full_name,
    profilePhotoUrl: row.profile_photo_url,
    headline: row.headline,
    bio: row.bio,
    experienceYears: Number(row.experience_years || 0),
    phone: row.phone,
    city: row.city,
    area: row.area,
    serviceAreaId: row.service_area_id,
    latitude: lat,
    longitude: lng,
    distanceKm,
    supportedCategories: parseJsonArray(row.supported_categories_json),
    supportedBrands: parseJsonArray(row.supported_brands_json),
    qualifications: parseJsonArray(row.qualifications_json),
    isIndependent: Boolean(row.is_independent),
    isAvailable: Boolean(row.is_available),
    verificationStatus: row.verification_status,
    isVerified: row.verification_status === 'approved',
    isDemo,
    rating: reviewsCount > 0 ? Number(row.rating) : 0,
    reviewsCount,
    activeGarageCount: row.active_garage_count !== undefined ? Number(row.active_garage_count) : undefined,
    createdAt: row.created_at,
  };
}

function mapSkill(row) {
  return {
    id: row.id,
    mechanicId: row.mechanic_id,
    categoryId: row.category_id,
    categoryName: row.category_name || undefined,
    categoryNameBn: row.category_name_bn || undefined,
    skillName: row.skill_name,
    proficiencyLevel: row.proficiency_level,
    yearsExperience: Number(row.years_experience || 0),
    pricingType: row.pricing_type,
    baseFee: row.base_fee !== null && row.base_fee !== undefined ? Number(row.base_fee) : null,
  };
}

function mapAvailability(row) {
  return {
    id: row.id,
    dayOfWeek: Number(row.day_of_week),
    dayName: DAY_NAMES[Number(row.day_of_week)] || `Day ${row.day_of_week}`,
    startTime: String(row.start_time).slice(0, 5),
    endTime: String(row.end_time).slice(0, 5),
    isAvailable: Boolean(row.is_available),
  };
}

export async function discoverMechanics({
  lat = null,
  lng = null,
  city = '',
  area = '',
  specialty = '',
  vehicleCategory = '',
  brand = '',
  availableOnly = false,
  independentOnly = false,
  search = '',
  sort = 'rating',
} = {}) {
  // Public discovery returns strictly admin/super-admin approved mechanics.
  const where = ["m.verification_status = 'approved'"];
  const params = [];

  if (city && city !== 'All Bangladesh') {
    where.push('LOWER(m.city) = LOWER(?)');
    params.push(city.trim());
  }
  if (area) {
    where.push('LOWER(m.area) LIKE LOWER(?)');
    params.push(`%${area.trim()}%`);
  }
  if (String(availableOnly) === 'true') {
    where.push('m.is_available = 1');
  }
  if (String(independentOnly) === 'true') {
    where.push('m.is_independent = 1');
  }
  if (search) {
    const like = `%${search.trim()}%`;
    where.push(
      `(m.full_name LIKE ? OR m.headline LIKE ? OR m.bio LIKE ? OR m.city LIKE ? OR m.area LIKE ?
        OR EXISTS (SELECT 1 FROM mechanic_skills ms2 WHERE ms2.mechanic_id = m.id AND ms2.skill_name LIKE ?))`
    );
    params.push(like, like, like, like, like, like);
  }
  if (specialty) {
    where.push(
      `(EXISTS (SELECT 1 FROM mechanic_skills ms3 LEFT JOIN provider_service_categories psc3 ON psc3.id = ms3.category_id
                WHERE ms3.mechanic_id = m.id AND (psc3.id = ? OR psc3.slug = ? OR ms3.skill_name LIKE ?))
        OR m.headline LIKE ?)`
    );
    params.push(specialty, specialty, `%${specialty}%`, `%${specialty}%`);
  }
  if (vehicleCategory) {
    where.push('JSON_CONTAINS(COALESCE(m.supported_categories_json, "[]"), JSON_QUOTE(?))');
    params.push(vehicleCategory);
  }
  if (brand) {
    where.push('LOWER(COALESCE(m.supported_brands_json, "")) LIKE LOWER(?)');
    params.push(`%${brand.trim()}%`);
  }

  const [rows] = await pool.query(
    `SELECT m.*,
            COUNT(DISTINCT CASE WHEN gmm.status = 'active' THEN gmm.garage_id END) AS active_garage_count
     FROM mechanics m
     LEFT JOIN garage_mechanic_memberships gmm ON gmm.mechanic_id = m.id
     WHERE ${where.join(' AND ')}
     GROUP BY m.id`,
    params
  );

  const hasGeo =
    lat !== null &&
    lng !== null &&
    lat !== '' &&
    lng !== '' &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng));
  const userGeo = hasGeo ? { lat: Number(lat), lng: Number(lng) } : null;

  const mechIds = rows.map((r) => r.id);
  const skillsMap = new Map();
  const availMap = new Map();
  const garageMap = new Map();

  if (mechIds.length > 0) {
    const ph = mechIds.map(() => '?').join(',');
    const [skillRows] = await pool.query(
      `SELECT ms.*, psc.name AS category_name, psc.name_bn AS category_name_bn
       FROM mechanic_skills ms
       LEFT JOIN provider_service_categories psc ON psc.id = ms.category_id
       WHERE ms.mechanic_id IN (${ph}) ORDER BY ms.years_experience DESC`,
      mechIds
    );
    for (const s of skillRows) {
      if (!skillsMap.has(s.mechanic_id)) skillsMap.set(s.mechanic_id, []);
      skillsMap.get(s.mechanic_id).push(mapSkill(s));
    }

    const [avRows] = await pool.query(
      `SELECT * FROM mechanic_availability WHERE mechanic_id IN (${ph}) ORDER BY day_of_week ASC`,
      mechIds
    );
    for (const a of avRows) {
      if (!availMap.has(a.mechanic_id)) availMap.set(a.mechanic_id, []);
      availMap.get(a.mechanic_id).push(mapAvailability(a));
    }

    const [garRows] = await pool.query(
      `SELECT gmm.mechanic_id, g.id AS garage_id, g.name AS garage_name, g.city AS garage_city,
              g.area AS garage_area, gmm.role_title
       FROM garage_mechanic_memberships gmm
       INNER JOIN garages g ON g.id = gmm.garage_id
       WHERE gmm.mechanic_id IN (${ph}) AND gmm.status = 'active' AND g.verification_status = 'approved'
       ORDER BY gmm.created_at ASC`,
      mechIds
    );
    for (const gr of garRows) {
      if (!garageMap.has(gr.mechanic_id)) garageMap.set(gr.mechanic_id, []);
      garageMap.get(gr.mechanic_id).push({
        id: gr.garage_id,
        name: gr.garage_name,
        city: gr.garage_city,
        area: gr.garage_area,
        roleTitle: gr.role_title,
      });
    }
  }

  const mapped = rows.map((r) => {
    const affiliatedGarages = garageMap.get(r.id) || [];
    return {
      ...mapPublicMechanic(r, userGeo),
      skills: skillsMap.get(r.id) || [],
      availability: availMap.get(r.id) || [],
      affiliatedGarages,
      associatedGarage: affiliatedGarages[0] || null,
    };
  });

  if (sort === 'distance' && hasGeo) {
    mapped.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  } else if (sort === 'experience') {
    mapped.sort((a, b) => b.experienceYears - a.experienceYears);
  } else {
    mapped.sort((a, b) => b.reviewsCount - a.reviewsCount || (b.rating ?? 0) - (a.rating ?? 0) || b.experienceYears - a.experienceYears);
  }

  return mapped;
}

export async function getMechanicPublicDetail(mechanicId, { requesterUser = null } = {}) {
  const [[mech]] = await pool.query('SELECT * FROM mechanics WHERE id = ? OR user_id = ? LIMIT 1', [
    mechanicId,
    mechanicId,
  ]);
  if (!mech) {
    throw new AppError('Mechanic profile not found.', 404, 'MECHANIC_NOT_FOUND');
  }

  const isPrivilegedViewer =
    requesterUser &&
    (mech.user_id === requesterUser.id || ['admin', 'super_admin'].includes(requesterUser.role));

  if (mech.verification_status !== 'approved' && !isPrivilegedViewer) {
    throw new AppError('Mechanic profile is not publicly verified.', 404, 'MECHANIC_NOT_FOUND');
  }

  const [skills] = await pool.query(
    `SELECT ms.*, psc.name AS category_name, psc.name_bn AS category_name_bn
     FROM mechanic_skills ms
     LEFT JOIN provider_service_categories psc ON psc.id = ms.category_id
     WHERE ms.mechanic_id = ? ORDER BY ms.years_experience DESC`,
    [mech.id]
  );

  const [availability] = await pool.query(
    'SELECT * FROM mechanic_availability WHERE mechanic_id = ? ORDER BY day_of_week ASC',
    [mech.id]
  );

  const [garages] = await pool.query(
    `SELECT g.id, g.name, g.slug, g.city, g.area, g.logo_url, gmm.role_title
     FROM garage_mechanic_memberships gmm
     INNER JOIN garages g ON g.id = gmm.garage_id
     WHERE gmm.mechanic_id = ? AND gmm.status = 'active' AND g.verification_status = 'approved'`,
    [mech.id]
  );

  const [reviews] = await pool.query(
    `SELECT pr.id, pr.rating, pr.comment, pr.created_at, u.name AS customer_name
     FROM provider_reviews pr
     INNER JOIN users u ON u.id = pr.customer_user_id
     WHERE pr.mechanic_id = ? AND pr.status = 'published'
     ORDER BY pr.created_at DESC LIMIT 20`,
    [mech.id]
  );

  return {
    mechanic: mapPublicMechanic(mech),
    skills: skills.map(mapSkill),
    availability: availability.map(mapAvailability),
    affiliatedGarages: garages.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      city: g.city,
      area: g.area,
      logoUrl: g.logo_url,
      roleTitle: g.role_title,
    })),
    reviews: reviews.map((rv) => ({
      id: rv.id,
      rating: Number(rv.rating),
      comment: rv.comment,
      customerName: rv.customer_name,
      createdAt: rv.created_at,
    })),
  };
}

export async function getMechanicWorkspace(userId) {
  const [[mech]] = await pool.query('SELECT * FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) {
    return { mechanic: null, skills: [], availability: [], invitations: [], documents: [] };
  }

  const [skills] = await pool.query(
    `SELECT ms.*, psc.name AS category_name, psc.name_bn AS category_name_bn
     FROM mechanic_skills ms
     LEFT JOIN provider_service_categories psc ON psc.id = ms.category_id
     WHERE ms.mechanic_id = ? ORDER BY ms.years_experience DESC`,
    [mech.id]
  );
  const [availability] = await pool.query(
    'SELECT * FROM mechanic_availability WHERE mechanic_id = ? ORDER BY day_of_week ASC',
    [mech.id]
  );
  const [invitations] = await pool.query(
    `SELECT gmm.*, g.name AS garage_name, g.city AS garage_city, g.area AS garage_area,
            g.logo_url AS garage_logo, g.verification_status AS garage_verification_status
     FROM garage_mechanic_memberships gmm
     INNER JOIN garages g ON g.id = gmm.garage_id
     WHERE gmm.mechanic_id = ? AND gmm.status != 'removed'
     ORDER BY gmm.created_at DESC`,
    [mech.id]
  );
  const [docs] = await pool.query(
    `SELECT id, mechanic_id, doc_type, title, file_mime, status, review_notes, reviewed_at, created_at
     FROM mechanic_verification_documents
     WHERE mechanic_id = ? ORDER BY created_at DESC`,
    [mech.id]
  );

  return {
    mechanic: {
      ...mapPublicMechanic(mech),
      verificationNotes: mech.verification_notes,
      verifiedAt: mech.verified_at,
    },
    skills: skills.map(mapSkill),
    availability: availability.map(mapAvailability),
    invitations: invitations.map((inv) => ({
      id: inv.id,
      garageId: inv.garage_id,
      garageName: inv.garage_name,
      garageCity: inv.garage_city,
      garageArea: inv.garage_area,
      garageLogo: inv.garage_logo,
      garageVerified: inv.garage_verification_status === 'approved',
      roleTitle: inv.role_title,
      status: inv.status,
      invitationNote: inv.invitation_note,
      respondedAt: inv.responded_at,
      createdAt: inv.created_at,
    })),
    documents: docs.map((d) => ({
      id: d.id,
      docType: d.doc_type,
      title: d.title,
      fileMime: d.file_mime,
      status: d.status,
      reviewNotes: d.review_notes,
      reviewedAt: d.reviewed_at,
      createdAt: d.created_at,
      viewPath: `/api/v1/service-network/documents/mechanic/${d.id}`,
    })),
  };
}

export async function upsertMechanicProfile(userId, body = {}, ipAddress = null) {
  const fullName = String(body.fullName || '').trim();
  const rawPhone = String(body.phone || '').trim();
  const city = String(body.city || '').trim();
  const area = String(body.area || '').trim();

  if (fullName.length < 2 || !rawPhone || !city || !area) {
    throw new AppError('Full name, phone number, city, and service area are required.', 400, 'VALIDATION_ERROR');
  }
  const phoneCheck = validateBangladeshiPhone(rawPhone);
  if (!phoneCheck.valid) {
    throw new AppError(phoneCheck.error, 400, 'INVALID_PHONE_NUMBER');
  }
  const phone = phoneCheck.e164;

  const supportedCategories = normalizeStringArray(body.supportedCategories);
  const supportedBrands = normalizeStringArray(body.supportedBrands);
  const qualifications = normalizeStringArray(body.qualifications);
  const expYears = Math.max(0, Math.min(60, Number(body.experienceYears) || 0));
  const lat = body.latitude !== '' && body.latitude !== undefined && body.latitude !== null ? Number(body.latitude) : null;
  const lng = body.longitude !== '' && body.longitude !== undefined && body.longitude !== null ? Number(body.longitude) : null;
  const isIndependent = body.isIndependent !== undefined ? (body.isIndependent ? 1 : 0) : 1;
  const isAvailable = body.isAvailable !== undefined ? (body.isAvailable ? 1 : 0) : 1;
  const submitForReview = Boolean(body.submitForReview);

  const [[existing]] = await pool.query('SELECT * FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);

  if (!existing) {
    const id = `mech-${Date.now()}-${crypto.randomInt(10, 99)}`;
    const nextStatus = submitForReview ? 'pending' : 'draft';
    await pool.query(
      `INSERT INTO mechanics
        (id, user_id, full_name, headline, bio, experience_years, phone, city, area, service_area_id,
         latitude, longitude, supported_categories_json, supported_brands_json, qualifications_json,
         is_independent, is_available, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        fullName,
        body.headline ? String(body.headline).trim() : null,
        body.bio ? String(body.bio).trim() : null,
        expYears,
        phone,
        city,
        area,
        body.serviceAreaId || null,
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lng) ? lng : null,
        JSON.stringify(supportedCategories),
        JSON.stringify(supportedBrands),
        JSON.stringify(qualifications),
        isIndependent,
        isAvailable,
        nextStatus,
      ]
    );
  } else {
    let nextStatus = existing.verification_status;
    if (submitForReview && ['draft', 'rejected'].includes(existing.verification_status)) {
      nextStatus = 'pending';
    }

    await pool.query(
      `UPDATE mechanics
       SET full_name = ?, headline = ?, bio = ?, experience_years = ?, phone = ?,
           city = ?, area = ?, service_area_id = ?, latitude = ?, longitude = ?,
           supported_categories_json = ?, supported_brands_json = ?, qualifications_json = ?,
           is_independent = ?, is_available = ?, verification_status = ?
       WHERE id = ?`,
      [
        fullName,
        body.headline !== undefined ? String(body.headline || '').trim() || null : existing.headline,
        body.bio !== undefined ? String(body.bio || '').trim() || null : existing.bio,
        expYears,
        phone,
        city,
        area,
        body.serviceAreaId !== undefined ? body.serviceAreaId || null : existing.service_area_id,
        Number.isFinite(lat) ? lat : existing.latitude,
        Number.isFinite(lng) ? lng : existing.longitude,
        JSON.stringify(supportedCategories),
        JSON.stringify(supportedBrands),
        JSON.stringify(qualifications),
        isIndependent,
        isAvailable,
        nextStatus,
        existing.id,
      ]
    );

    await logAuditAction({
      actorUserId: userId,
      actorRole: 'mechanic',
      action: submitForReview ? 'MECHANIC_SUBMITTED_FOR_VERIFICATION' : 'MECHANIC_PROFILE_UPDATED',
      entityType: 'mechanic',
      entityId: existing.id,
      ipAddress,
      details: { city, area, verificationStatus: nextStatus },
    });
  }

  return getMechanicWorkspace(userId);
}

export async function updateMechanicPhoto(userId, file) {
  const [[mech]] = await pool.query('SELECT * FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) throw new AppError('Save your mechanic profile before uploading a photo.', 400, 'MECHANIC_NOT_CREATED');
  if (!file) throw new AppError('Please choose a valid JPG, PNG, or WebP photo.', 400, 'FILE_REQUIRED');

  await validateUploadedImageContent(file, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
  const newUrl = `/uploads/providers/${file.filename}`;
  await safeDeleteLocalUpload(mech.profile_photo_url, uploadPath);
  await pool.query('UPDATE mechanics SET profile_photo_url = ? WHERE id = ?', [newUrl, mech.id]);
  return getMechanicWorkspace(userId);
}

export async function addOrUpdateMechanicSkill(userId, skillId = null, body = {}) {
  const [[mech]] = await pool.query('SELECT id FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) throw new AppError('Mechanic profile not found.', 404, 'MECHANIC_NOT_FOUND');

  const skillName = String(body.skillName || '').trim();
  if (skillName.length < 2) throw new AppError('Skill name is required.', 400, 'VALIDATION_ERROR');

  const level = ['intermediate', 'senior', 'master'].includes(body.proficiencyLevel)
    ? body.proficiencyLevel
    : 'senior';
  const pricingType = ['fixed', 'hourly', 'quotation'].includes(body.pricingType) ? body.pricingType : 'quotation';
  const baseFee =
    pricingType === 'quotation'
      ? null
      : body.baseFee !== undefined && body.baseFee !== null && body.baseFee !== ''
        ? Number(body.baseFee)
        : null;
  const years = Math.max(0, Math.min(60, Number(body.yearsExperience) || 1));

  if (!skillId) {
    const id = `mskill-${Date.now()}-${crypto.randomInt(10, 99)}`;
    await pool.query(
      `INSERT INTO mechanic_skills (id, mechanic_id, category_id, skill_name, proficiency_level, years_experience, pricing_type, base_fee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, mech.id, body.categoryId || null, skillName, level, years, pricingType, baseFee]
    );
  } else {
    const [res] = await pool.query(
      `UPDATE mechanic_skills
       SET category_id = ?, skill_name = ?, proficiency_level = ?, years_experience = ?, pricing_type = ?, base_fee = ?
       WHERE id = ? AND mechanic_id = ?`,
      [body.categoryId || null, skillName, level, years, pricingType, baseFee, skillId, mech.id]
    );
    if (res.affectedRows === 0) throw new AppError('Skill not found or unauthorized.', 404, 'SKILL_NOT_FOUND');
  }

  return getMechanicWorkspace(userId);
}

export async function deleteMechanicSkill(userId, skillId) {
  const [[mech]] = await pool.query('SELECT id FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) throw new AppError('Mechanic profile not found.', 404, 'MECHANIC_NOT_FOUND');

  const [res] = await pool.query('DELETE FROM mechanic_skills WHERE id = ? AND mechanic_id = ?', [
    skillId,
    mech.id,
  ]);
  if (res.affectedRows === 0) throw new AppError('Skill not found or unauthorized.', 404, 'SKILL_NOT_FOUND');
  return getMechanicWorkspace(userId);
}

export async function updateMechanicAvailabilitySchedule(userId, slots = []) {
  const [[mech]] = await pool.query('SELECT id FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) throw new AppError('Mechanic profile not found.', 404, 'MECHANIC_NOT_FOUND');
  if (!Array.isArray(slots)) throw new AppError('Availability schedule must be an array.', 400, 'VALIDATION_ERROR');

  for (const s of slots) {
    const day = Number(s.dayOfWeek);
    if (!Number.isInteger(day) || day < 0 || day > 6) continue;
    const startTime = /^\d{2}:\d{2}(:\d{2})?$/.test(String(s.startTime || '')) ? String(s.startTime).slice(0, 5) + ':00' : '09:00:00';
    const endTime = /^\d{2}:\d{2}(:\d{2})?$/.test(String(s.endTime || '')) ? String(s.endTime).slice(0, 5) + ':00' : '20:00:00';
    const avail = s.isAvailable ? 1 : 0;

    await pool.query(
      `INSERT INTO mechanic_availability (mechanic_id, day_of_week, start_time, end_time, is_available)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE start_time = VALUES(start_time), end_time = VALUES(end_time), is_available = VALUES(is_available)`,
      [mech.id, day, startTime, endTime, avail]
    );
  }

  return getMechanicWorkspace(userId);
}

export async function addMechanicVerificationDocument(
  userId,
  { docType = 'technical_certificate', title = '' },
  file,
  ipAddress = null
) {
  const [[mech]] = await pool.query('SELECT * FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) {
    if (file?.path) await import('node:fs/promises').then((fs) => fs.unlink(file.path).catch(() => {}));
    throw new AppError('Save your mechanic profile before submitting verification documents.', 400, 'MECHANIC_NOT_CREATED');
  }
  if (!file) throw new AppError('Please upload a JPG, PNG, WebP, or PDF verification document.', 400, 'FILE_REQUIRED');

  const sig = await validateUploadedImageContent(file, { allowGif: false, allowPdf: true, maxBytes: 5 * 1024 * 1024 });
  const allowedTypes = new Set(['nid', 'technical_certificate', 'workshop_letter', 'other']);
  const safeDocType = allowedTypes.has(docType) ? docType : 'technical_certificate';
  const cleanTitle = String(title || '').trim() || `${safeDocType.replace('_', ' ')} Document`;
  const id = `mdoc-${Date.now()}-${crypto.randomInt(10, 99)}`;

  await pool.query(
    `INSERT INTO mechanic_verification_documents (id, mechanic_id, uploaded_by, doc_type, title, file_url, file_mime, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted')`,
    [id, mech.id, userId, safeDocType, cleanTitle, file.filename, sig?.mime || file.mimetype]
  );

  if (mech.verification_status === 'draft' || mech.verification_status === 'rejected') {
    await pool.query("UPDATE mechanics SET verification_status = 'pending' WHERE id = ?", [mech.id]);
  }

  await logAuditAction({
    actorUserId: userId,
    actorRole: 'mechanic',
    action: 'MECHANIC_DOC_SUBMITTED',
    entityType: 'mechanic',
    entityId: mech.id,
    ipAddress,
    details: { docId: id, docType: safeDocType },
  });

  return getMechanicWorkspace(userId);
}

export async function respondToGarageInvitation(userId, membershipId, { decision }, ipAddress = null) {
  const [[mech]] = await pool.query('SELECT * FROM mechanics WHERE user_id = ? LIMIT 1', [userId]);
  if (!mech) throw new AppError('Mechanic profile not found.', 404, 'MECHANIC_NOT_FOUND');

  if (!['accept', 'reject'].includes(decision)) {
    throw new AppError('Decision must be accept or reject.', 400, 'VALIDATION_ERROR');
  }

  const [[membership]] = await pool.query(
    `SELECT gmm.*, g.owner_user_id, g.name AS garage_name
     FROM garage_mechanic_memberships gmm
     INNER JOIN garages g ON g.id = gmm.garage_id
     WHERE gmm.id = ? AND gmm.mechanic_id = ? LIMIT 1`,
    [membershipId, mech.id]
  );
  if (!membership) {
    throw new AppError('Garage invitation not found or does not belong to you.', 404, 'INVITATION_NOT_FOUND');
  }
  if (membership.status !== 'invited') {
    throw new AppError(`Invitation is already ${membership.status}.`, 400, 'INVALID_INVITATION_STATE');
  }

  const nextStatus = decision === 'accept' ? 'active' : 'rejected';
  await pool.query(
    'UPDATE garage_mechanic_memberships SET status = ?, responded_at = NOW() WHERE id = ?',
    [nextStatus, membershipId]
  );

  await createNotification({
    userId: membership.owner_user_id,
    type: 'garage_membership',
    title: `Mechanic ${decision === 'accept' ? 'Joined Team' : 'Declined Invitation'}`,
    message: `${mech.full_name} ${decision === 'accept' ? 'accepted' : 'declined'} the invitation for ${membership.garage_name}.`,
    linkUrl: '/garage-dashboard?tab=team',
    referenceType: 'garage',
    referenceId: membership.garage_id,
  });

  await logAuditAction({
    actorUserId: userId,
    actorRole: 'mechanic',
    action: decision === 'accept' ? 'GARAGE_INVITATION_ACCEPTED' : 'GARAGE_INVITATION_REJECTED',
    entityType: 'garage_membership',
    entityId: membershipId,
    ipAddress,
    details: { garageId: membership.garage_id, mechanicId: mech.id },
  });

  return getMechanicWorkspace(userId);
}
