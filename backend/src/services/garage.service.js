import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { haversineKm, normalizeStringArray, parseJsonArray, slugifyText } from '../utils/geo.js';
import { normalizePhoneDigits } from '../utils/bootstrapSuperAdmin.js';
import { validateBangladeshiPhone } from '../utils/phoneValidation.js';
import { safeDeleteLocalUpload, validateUploadedImageContent } from '../utils/fileSecurity.js';
import { uploadPath } from '../middleware/upload.middleware.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';

function isDemoGarageRow(row) {
  const id = String(row.id || '');
  const email = String(row.contact_email || '');
  const name = String(row.name || '');
  const desc = String(row.description || '');
  return (
    id.startsWith('demo-bd-') ||
    email.includes('.demo@') ||
    /\[DEMO\]|DEMO\/SAMPLE/i.test(name) ||
    /DEMO\/SAMPLE/i.test(desc)
  );
}

function mapPublicGarage(row, userGeo = null) {
  const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
  const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
  const distanceKm = userGeo && lat !== null && lng !== null ? haversineKm(userGeo.lat, userGeo.lng, lat, lng) : null;
  const reviewsCount = Number(row.reviews_count || 0);
  const isVerified = row.verification_status === 'approved';
  const isDemo = isDemoGarageRow(row);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    logoUrl: row.logo_url,
    coverImageUrl: row.cover_image_url,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    address: row.address,
    city: row.city,
    area: row.area,
    serviceAreaId: row.service_area_id,
    latitude: lat,
    longitude: lng,
    distanceKm,
    openingHours: row.opening_hours,
    facilities: parseJsonArray(row.facilities_json),
    supportedCategories: parseJsonArray(row.supported_categories_json),
    supportedBrands: parseJsonArray(row.supported_brands_json),
    verificationStatus: row.verification_status,
    isVerified,
    isDemo,
    isActive: Boolean(row.is_active),
    rating: reviewsCount > 0 ? Number(row.rating) : 0,
    reviewsCount,
    servicesCount: row.services_count !== undefined ? Number(row.services_count) : undefined,
    teamCount: row.team_count !== undefined ? Number(row.team_count) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapGarageService(row) {
  return {
    id: row.id,
    garageId: row.garage_id,
    categoryId: row.category_id,
    categoryName: row.category_name || undefined,
    categoryNameBn: row.category_name_bn || undefined,
    machineCategoryId: row.machine_category_id,
    serviceName: row.service_name,
    description: row.description,
    pricingType: row.pricing_type,
    price: row.price !== null && row.price !== undefined ? Number(row.price) : null,
    estimatedDurationMins: Number(row.estimated_duration_mins || 60),
    isAvailable: Boolean(row.is_available),
    createdAt: row.created_at,
  };
}

export async function discoverGarages({
  lat = null,
  lng = null,
  city = '',
  area = '',
  serviceCategory = '',
  vehicleCategory = '',
  brand = '',
  availableOnly = false,
  verifiedOnly = true,
  search = '',
  sort = 'rating',
} = {}) {
  // Public discovery never elevates unverified garages as verified; default returns strictly approved active garages.
  const where = ['g.is_active = 1', "g.verification_status = 'approved'"];
  const params = [];

  if (String(verifiedOnly) === 'false') {
    // Even if verifiedOnly=false is passed, never expose suspended/draft/rejected garages in public customer discovery
    where[1] = "g.verification_status = 'approved'";
  }

  if (city && city !== 'All Bangladesh') {
    where.push('LOWER(g.city) = LOWER(?)');
    params.push(city.trim());
  }
  if (area) {
    where.push('LOWER(g.area) LIKE LOWER(?)');
    params.push(`%${area.trim()}%`);
  }
  if (search) {
    const like = `%${search.trim()}%`;
    where.push(
      `(g.name LIKE ? OR g.description LIKE ? OR g.city LIKE ? OR g.area LIKE ? OR g.address LIKE ?
        OR EXISTS (SELECT 1 FROM garage_services gs2 WHERE gs2.garage_id = g.id AND gs2.is_available = 1 AND gs2.service_name LIKE ?))`
    );
    params.push(like, like, like, like, like, like);
  }
  if (serviceCategory) {
    where.push(
      'EXISTS (SELECT 1 FROM garage_services gs3 INNER JOIN provider_service_categories psc3 ON psc3.id = gs3.category_id WHERE gs3.garage_id = g.id AND gs3.is_available = 1 AND (psc3.id = ? OR psc3.slug = ?))'
    );
    params.push(serviceCategory, serviceCategory);
  }
  if (vehicleCategory) {
    where.push(
      `(JSON_CONTAINS(COALESCE(g.supported_categories_json, '[]'), JSON_QUOTE(?))
        OR EXISTS (SELECT 1 FROM garage_services gs4 WHERE gs4.garage_id = g.id AND gs4.is_available = 1 AND gs4.machine_category_id = ?))`
    );
    params.push(vehicleCategory, vehicleCategory);
  }
  if (brand) {
    where.push('LOWER(COALESCE(g.supported_brands_json, "")) LIKE LOWER(?)');
    params.push(`%${brand.trim()}%`);
  }
  if (String(availableOnly) === 'true') {
    where.push('EXISTS (SELECT 1 FROM garage_services gs5 WHERE gs5.garage_id = g.id AND gs5.is_available = 1)');
  }

  const [rows] = await pool.query(
    `SELECT g.*,
            COUNT(DISTINCT CASE WHEN gs.is_available = 1 THEN gs.id END) AS services_count,
            COUNT(DISTINCT CASE WHEN gmm.status = 'active' THEN gmm.mechanic_id END) AS team_count
     FROM garages g
     LEFT JOIN garage_services gs ON gs.garage_id = g.id
     LEFT JOIN garage_mechanic_memberships gmm ON gmm.garage_id = g.id
     WHERE ${where.join(' AND ')}
     GROUP BY g.id`,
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

  const garageIds = rows.map((r) => r.id);
  const servicesMap = new Map();
  if (garageIds.length > 0) {
    const placeholders = garageIds.map(() => '?').join(',');
    const [svcRows] = await pool.query(
      `SELECT gs.*, psc.name AS category_name, psc.name_bn AS category_name_bn
       FROM garage_services gs
       LEFT JOIN provider_service_categories psc ON psc.id = gs.category_id
       WHERE gs.garage_id IN (${placeholders}) AND gs.is_available = 1
       ORDER BY gs.created_at ASC`,
      garageIds
    );
    for (const s of svcRows) {
      if (!servicesMap.has(s.garage_id)) servicesMap.set(s.garage_id, []);
      servicesMap.get(s.garage_id).push(mapGarageService(s));
    }
  }

  const mapped = rows.map((r) => {
    const services = servicesMap.get(r.id) || [];
    const numericPrices = services
      .map((s) => Number(s.price))
      .filter((p) => Number.isFinite(p) && p > 0);
    const priceRange = numericPrices.length > 0
      ? {
          min: Math.min(...numericPrices),
          max: Math.max(...numericPrices),
          hasQuotation: services.some((s) => s.pricingType === 'quotation'),
        }
      : services.some((s) => s.pricingType === 'quotation')
        ? { min: null, max: null, hasQuotation: true }
        : null;

    return {
      ...mapPublicGarage(r, userGeo),
      services,
      priceRange,
    };
  });

  if (sort === 'distance' && hasGeo) {
    mapped.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  } else if (sort === 'newest') {
    mapped.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else {
    mapped.sort((a, b) => b.reviewsCount - a.reviewsCount || (b.rating ?? 0) - (a.rating ?? 0));
  }

  return mapped;
}

export async function getGaragePublicDetail(garageId, { requesterUser = null } = {}) {
  const [[garage]] = await pool.query('SELECT * FROM garages WHERE id = ? OR slug = ? LIMIT 1', [
    garageId,
    garageId,
  ]);
  if (!garage) {
    throw new AppError('Garage not found.', 404, 'GARAGE_NOT_FOUND');
  }

  const isPrivilegedViewer =
    requesterUser &&
    (garage.owner_user_id === requesterUser.id ||
      ['admin', 'super_admin'].includes(requesterUser.role));

  if (garage.verification_status !== 'approved' && !isPrivilegedViewer) {
    throw new AppError('Garage profile is not publicly verified.', 404, 'GARAGE_NOT_FOUND');
  }

  const [services] = await pool.query(
    `SELECT gs.*, psc.name AS category_name, psc.name_bn AS category_name_bn
     FROM garage_services gs
     LEFT JOIN provider_service_categories psc ON psc.id = gs.category_id
     WHERE gs.garage_id = ? ${isPrivilegedViewer ? '' : 'AND gs.is_available = 1'}
     ORDER BY gs.created_at ASC`,
    [garage.id]
  );

  const [team] = await pool.query(
    `SELECT m.id, m.full_name, m.profile_photo_url, m.headline, m.experience_years,
            m.city, m.area, m.verification_status, m.is_available, m.rating, m.reviews_count,
            gmm.role_title, gmm.status AS membership_status
     FROM garage_mechanic_memberships gmm
     INNER JOIN mechanics m ON m.id = gmm.mechanic_id
     WHERE gmm.garage_id = ? AND gmm.status = 'active' ${
       isPrivilegedViewer ? '' : "AND m.verification_status = 'approved'"
     }
     ORDER BY gmm.created_at ASC`,
    [garage.id]
  );

  const [reviews] = await pool.query(
    `SELECT pr.id, pr.rating, pr.comment, pr.created_at, u.name AS customer_name
     FROM provider_reviews pr
     INNER JOIN users u ON u.id = pr.customer_user_id
     WHERE pr.garage_id = ? AND pr.status = 'published'
     ORDER BY pr.created_at DESC LIMIT 20`,
    [garage.id]
  );

  return {
    garage: mapPublicGarage(garage),
    services: services.map(mapGarageService),
    team: team.map((t) => ({
      id: t.id,
      fullName: t.full_name,
      profilePhotoUrl: t.profile_photo_url,
      headline: t.headline,
      experienceYears: Number(t.experience_years),
      city: t.city,
      area: t.area,
      roleTitle: t.role_title,
      isVerified: t.verification_status === 'approved',
      isAvailable: Boolean(t.is_available),
      rating: Number(t.reviews_count) > 0 ? Number(t.rating) : 0,
      reviewsCount: Number(t.reviews_count || 0),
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

export async function getOwnedGarageWorkspace(ownerUserId) {
  const [garages] = await pool.query(
    'SELECT * FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC',
    [ownerUserId]
  );

  if (garages.length === 0) {
    return {
      garage: null,
      services: [],
      team: [],
      documents: [],
    };
  }

  const primary = garages[0];
  const [services] = await pool.query(
    `SELECT gs.*, psc.name AS category_name, psc.name_bn AS category_name_bn
     FROM garage_services gs
     LEFT JOIN provider_service_categories psc ON psc.id = gs.category_id
     WHERE gs.garage_id = ?
     ORDER BY gs.created_at DESC`,
    [primary.id]
  );

  const [team] = await pool.query(
    `SELECT gmm.*, m.full_name, m.profile_photo_url, m.headline, m.experience_years,
            m.phone AS mechanic_phone, m.city, m.area, m.verification_status, m.is_available,
            m.rating, m.reviews_count, u.email AS mechanic_email
     FROM garage_mechanic_memberships gmm
     INNER JOIN mechanics m ON m.id = gmm.mechanic_id
     INNER JOIN users u ON u.id = m.user_id
     WHERE gmm.garage_id = ? AND gmm.status != 'removed'
     ORDER BY gmm.created_at DESC`,
    [primary.id]
  );

  const [docs] = await pool.query(
    `SELECT id, garage_id, doc_type, title, file_mime, status, review_notes, reviewed_at, created_at
     FROM garage_verification_documents
     WHERE garage_id = ?
     ORDER BY created_at DESC`,
    [primary.id]
  );

  return {
    garage: {
      ...mapPublicGarage(primary),
      verificationNotes: primary.verification_notes,
      verifiedAt: primary.verified_at,
    },
    services: services.map(mapGarageService),
    team: team.map((t) => ({
      membershipId: t.id,
      mechanicId: t.mechanic_id,
      fullName: t.full_name,
      email: t.mechanic_email,
      phone: t.mechanic_phone,
      profilePhotoUrl: t.profile_photo_url,
      headline: t.headline,
      experienceYears: Number(t.experience_years),
      city: t.city,
      area: t.area,
      roleTitle: t.role_title,
      status: t.status,
      invitationNote: t.invitation_note,
      isVerified: t.verification_status === 'approved',
      verificationStatus: t.verification_status,
      isAvailable: Boolean(t.is_available),
      rating: Number(t.reviews_count) > 0 ? Number(t.rating) : 0,
      reviewsCount: Number(t.reviews_count || 0),
      respondedAt: t.responded_at,
      createdAt: t.created_at,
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
      viewPath: `/api/v1/service-network/documents/garage/${d.id}`,
    })),
  };
}

export async function upsertGarageProfile(ownerUserId, body = {}, ipAddress = null) {
  const name = String(body.name || '').trim();
  const address = String(body.address || '').trim();
  const city = String(body.city || '').trim();
  const area = String(body.area || '').trim();
  const rawContactPhone = String(body.contactPhone || '').trim();

  if (name.length < 3 || address.length < 4 || !city || !area || !rawContactPhone) {
    throw new AppError(
      'Garage name, contact phone, street address, city, and area are required.',
      400,
      'VALIDATION_ERROR'
    );
  }
  const phoneCheck = validateBangladeshiPhone(rawContactPhone);
  if (!phoneCheck.valid) {
    throw new AppError(phoneCheck.error, 400, 'INVALID_PHONE_NUMBER');
  }
  const contactPhone = phoneCheck.e164;

  const facilities = normalizeStringArray(body.facilities);
  const supportedCategories = normalizeStringArray(body.supportedCategories);
  const supportedBrands = normalizeStringArray(body.supportedBrands);
  const lat = body.latitude !== '' && body.latitude !== undefined && body.latitude !== null ? Number(body.latitude) : null;
  const lng = body.longitude !== '' && body.longitude !== undefined && body.longitude !== null ? Number(body.longitude) : null;

  const [[existing]] = await pool.query(
    'SELECT * FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );

  const submitForReview = Boolean(body.submitForReview);

  if (!existing) {
    const id = `gar-${Date.now()}-${crypto.randomInt(10, 99)}`;
    const slug = `${slugifyText(name) || 'garage'}-${Date.now().toString().slice(-5)}`;
    const nextStatus = submitForReview ? 'pending' : 'draft';

    await pool.query(
      `INSERT INTO garages
        (id, owner_user_id, name, slug, description, contact_phone, contact_email, address, city, area, service_area_id,
         latitude, longitude, opening_hours, facilities_json, supported_categories_json, supported_brands_json,
         verification_status, is_active, rating, reviews_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0.00, 0)`,
      [
        id,
        ownerUserId,
        name,
        slug,
        body.description ? String(body.description).trim() : null,
        contactPhone,
        body.contactEmail ? String(body.contactEmail).trim().toLowerCase() : null,
        address,
        city,
        area,
        body.serviceAreaId || null,
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lng) ? lng : null,
        body.openingHours ? String(body.openingHours).trim() : '09:00 AM - 09:00 PM (Sat-Thu)',
        JSON.stringify(facilities),
        JSON.stringify(supportedCategories),
        JSON.stringify(supportedBrands),
        nextStatus,
      ]
    );

    await logAuditAction({
      actorUserId: ownerUserId,
      actorRole: 'garage_owner',
      action: submitForReview ? 'GARAGE_REGISTERED_PENDING' : 'GARAGE_DRAFT_CREATED',
      entityType: 'garage',
      entityId: id,
      ipAddress,
      details: { name, city, area, verificationStatus: nextStatus },
    });
  } else {
    let nextStatus = existing.verification_status;
    if (submitForReview && ['draft', 'rejected'].includes(existing.verification_status)) {
      nextStatus = 'pending';
    }

    await pool.query(
      `UPDATE garages
       SET name = ?, description = ?, contact_phone = ?, contact_email = ?,
           address = ?, city = ?, area = ?, service_area_id = ?,
           latitude = ?, longitude = ?, opening_hours = ?,
           facilities_json = ?, supported_categories_json = ?, supported_brands_json = ?,
           verification_status = ?
       WHERE id = ?`,
      [
        name,
        body.description !== undefined ? String(body.description || '').trim() || null : existing.description,
        contactPhone,
        body.contactEmail !== undefined
          ? String(body.contactEmail || '').trim().toLowerCase() || null
          : existing.contact_email,
        address,
        city,
        area,
        body.serviceAreaId !== undefined ? body.serviceAreaId || null : existing.service_area_id,
        Number.isFinite(lat) ? lat : existing.latitude,
        Number.isFinite(lng) ? lng : existing.longitude,
        body.openingHours ? String(body.openingHours).trim() : existing.opening_hours,
        JSON.stringify(facilities),
        JSON.stringify(supportedCategories),
        JSON.stringify(supportedBrands),
        nextStatus,
        existing.id,
      ]
    );

    await logAuditAction({
      actorUserId: ownerUserId,
      actorRole: 'garage_owner',
      action: submitForReview ? 'GARAGE_SUBMITTED_FOR_VERIFICATION' : 'GARAGE_PROFILE_UPDATED',
      entityType: 'garage',
      entityId: existing.id,
      ipAddress,
      details: { name, city, area, verificationStatus: nextStatus },
    });
  }

  return getOwnedGarageWorkspace(ownerUserId);
}

export async function updateGarageMedia(ownerUserId, { logoFile = null, coverFile = null } = {}) {
  const [[garage]] = await pool.query(
    'SELECT * FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );
  if (!garage) {
    throw new AppError('Please save your garage profile details before uploading media.', 400, 'GARAGE_NOT_CREATED');
  }
  if (!logoFile && !coverFile) {
    throw new AppError('Please provide a logo or cover image file.', 400, 'FILE_REQUIRED');
  }

  let nextLogo = garage.logo_url;
  let nextCover = garage.cover_image_url;

  if (logoFile) {
    await validateUploadedImageContent(logoFile, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
    nextLogo = `/uploads/providers/${logoFile.filename}`;
    await safeDeleteLocalUpload(garage.logo_url, uploadPath);
  }
  if (coverFile) {
    await validateUploadedImageContent(coverFile, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
    nextCover = `/uploads/providers/${coverFile.filename}`;
    await safeDeleteLocalUpload(garage.cover_image_url, uploadPath);
  }

  await pool.query('UPDATE garages SET logo_url = ?, cover_image_url = ? WHERE id = ?', [
    nextLogo,
    nextCover,
    garage.id,
  ]);

  return getOwnedGarageWorkspace(ownerUserId);
}

export async function addGarageVerificationDocument(
  ownerUserId,
  { docType = 'trade_license', title = '' },
  file,
  ipAddress = null
) {
  const [[garage]] = await pool.query(
    'SELECT * FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );
  if (!garage) {
    if (file?.path) await import('node:fs/promises').then((fs) => fs.unlink(file.path).catch(() => {}));
    throw new AppError('Create your garage profile before submitting verification documents.', 400, 'GARAGE_NOT_CREATED');
  }
  if (!file) {
    throw new AppError('Please upload a JPG, PNG, WebP, or PDF verification document.', 400, 'FILE_REQUIRED');
  }

  const sig = await validateUploadedImageContent(file, { allowGif: false, allowPdf: true, maxBytes: 5 * 1024 * 1024 });
  const allowedTypes = new Set(['trade_license', 'tin_certificate', 'workshop_photo', 'owner_nid', 'other']);
  const safeDocType = allowedTypes.has(docType) ? docType : 'trade_license';
  const cleanTitle = String(title || '').trim() || `${safeDocType.replace('_', ' ')} Document`;
  const id = `gdoc-${Date.now()}-${crypto.randomInt(10, 99)}`;

  await pool.query(
    `INSERT INTO garage_verification_documents (id, garage_id, uploaded_by, doc_type, title, file_url, file_mime, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted')`,
    [id, garage.id, ownerUserId, safeDocType, cleanTitle, file.filename, sig?.mime || file.mimetype]
  );

  // Automatically promote draft -> pending when a garage owner submits verification docs
  if (garage.verification_status === 'draft' || garage.verification_status === 'rejected') {
    await pool.query("UPDATE garages SET verification_status = 'pending' WHERE id = ?", [garage.id]);
  }

  await logAuditAction({
    actorUserId: ownerUserId,
    actorRole: 'garage_owner',
    action: 'GARAGE_DOC_SUBMITTED',
    entityType: 'garage',
    entityId: garage.id,
    ipAddress,
    details: { docId: id, docType: safeDocType },
  });

  return getOwnedGarageWorkspace(ownerUserId);
}

export async function addOrUpdateGarageService(ownerUserId, serviceId = null, body = {}) {
  const [[garage]] = await pool.query(
    'SELECT * FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );
  if (!garage) {
    throw new AppError('Create your garage profile before configuring services.', 400, 'GARAGE_NOT_CREATED');
  }

  const serviceName = String(body.serviceName || '').trim();
  const pricingType = ['fixed', 'starting_from', 'quotation'].includes(body.pricingType)
    ? body.pricingType
    : 'fixed';
  const price =
    pricingType === 'quotation'
      ? null
      : body.price !== undefined && body.price !== null && body.price !== ''
        ? Number(body.price)
        : null;

  if (serviceName.length < 3) {
    throw new AppError('Service name must be at least 3 characters.', 400, 'VALIDATION_ERROR');
  }
  if (pricingType !== 'quotation' && (!Number.isFinite(price) || price <= 0)) {
    throw new AppError('Please provide a valid BDT price for non-quotation services.', 400, 'VALIDATION_ERROR');
  }

  const duration = Math.max(10, Math.min(1440, Number(body.estimatedDurationMins) || 60));
  const isAvailable = body.isAvailable !== undefined ? (body.isAvailable ? 1 : 0) : 1;

  if (!serviceId) {
    const id = `gsvc-${Date.now()}-${crypto.randomInt(10, 99)}`;
    await pool.query(
      `INSERT INTO garage_services
        (id, garage_id, category_id, machine_category_id, service_name, description, pricing_type, price, estimated_duration_mins, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        garage.id,
        body.categoryId || null,
        body.machineCategoryId || null,
        serviceName,
        body.description ? String(body.description).trim() : null,
        pricingType,
        price,
        duration,
        isAvailable,
      ]
    );
  } else {
    const [res] = await pool.query(
      `UPDATE garage_services
       SET category_id = ?, machine_category_id = ?, service_name = ?, description = ?,
           pricing_type = ?, price = ?, estimated_duration_mins = ?, is_available = ?
       WHERE id = ? AND garage_id = ?`,
      [
        body.categoryId || null,
        body.machineCategoryId || null,
        serviceName,
        body.description ? String(body.description).trim() : null,
        pricingType,
        price,
        duration,
        isAvailable,
        serviceId,
        garage.id,
      ]
    );
    if (res.affectedRows === 0) {
      throw new AppError('Garage service not found or unauthorized.', 404, 'SERVICE_NOT_FOUND');
    }
  }

  return getOwnedGarageWorkspace(ownerUserId);
}

export async function deleteGarageService(ownerUserId, serviceId) {
  const [[garage]] = await pool.query(
    'SELECT id FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );
  if (!garage) throw new AppError('Garage not found.', 404, 'GARAGE_NOT_FOUND');

  const [res] = await pool.query('DELETE FROM garage_services WHERE id = ? AND garage_id = ?', [
    serviceId,
    garage.id,
  ]);
  if (res.affectedRows === 0) {
    throw new AppError('Service item not found or unauthorized.', 404, 'SERVICE_NOT_FOUND');
  }
  return getOwnedGarageWorkspace(ownerUserId);
}

/**
 * Authorized workflow for a garage_owner to invite an existing mechanic OR register a mechanic account
 * and send a membership invitation (never bypassing mechanic verification or consent).
 */
export async function inviteOrRegisterGarageMechanic(ownerUserId, body = {}, ipAddress = null) {
  const [[garage]] = await pool.query(
    'SELECT * FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );
  if (!garage) {
    throw new AppError('Please register your garage profile before inviting mechanics.', 400, 'GARAGE_NOT_CREATED');
  }

  const mode = body.mode === 'register' ? 'register' : 'invite';
  const roleTitle = String(body.roleTitle || 'Service Mechanic').trim().slice(0, 120);
  const invitationNote = body.note ? String(body.note).trim().slice(0, 300) : null;

  let mechanicRow = null;
  let mechanicUserId = null;

  if (mode === 'invite') {
    const identifier = String(body.identifier || body.email || body.phone || body.mechanicId || '').trim();
    if (!identifier) {
      throw new AppError('Please provide the mechanic email, phone number, or Mechanic ID.', 400, 'VALIDATION_ERROR');
    }
    const norm = normalizePhoneDigits(identifier);
    const [rows] = await pool.query(
      `SELECT m.*, u.email, u.normalized_phone
       FROM mechanics m
       INNER JOIN users u ON u.id = m.user_id
       WHERE m.id = ? OR LOWER(u.email) = LOWER(?) ${norm ? 'OR u.normalized_phone = ?' : ''}
       LIMIT 1`,
      norm ? [identifier, identifier, norm] : [identifier, identifier]
    );
    mechanicRow = rows[0] || null;
    if (!mechanicRow) {
      throw new AppError('No registered mechanic found matching that email, phone, or ID.', 404, 'MECHANIC_NOT_FOUND');
    }
    mechanicUserId = mechanicRow.user_id;
  } else {
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const rawPhone = String(body.phone || '').trim();
    const password = String(body.password || '');

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !rawPhone || password.length < 6) {
      throw new AppError(
        'Mechanic full name, valid email, phone number, and temporary password (6+ chars) are required.',
        400,
        'VALIDATION_ERROR'
      );
    }
    const phoneCheck = validateBangladeshiPhone(rawPhone);
    if (!phoneCheck.valid) {
      throw new AppError(phoneCheck.error, 400, 'INVALID_PHONE_NUMBER');
    }
    const phone = phoneCheck.e164;
    const normPhone = phoneCheck.canonical;

    const [[dupEmail]] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (dupEmail) throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    const [[dupPhone]] = await pool.query('SELECT id FROM users WHERE normalized_phone = ? LIMIT 1', [normPhone]);
    if (dupPhone) throw new AppError('An account with this phone number already exists.', 409, 'PHONE_EXISTS');

    const conn = await pool.getConnection();
    const newUserId = `user-${Date.now()}-${crypto.randomInt(10, 99)}`;
    const newMechId = `mech-${Date.now()}-${crypto.randomInt(10, 99)}`;
    try {
      await conn.beginTransaction();
      const pwHash = await bcrypt.hash(password, 10);
      await conn.query(
        `INSERT INTO users (id, name, email, phone, normalized_phone, password_hash, role, location, is_verified, is_active, password_changed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'mechanic', ?, 0, 1, NOW())`,
        [newUserId, fullName, email, phone, normPhone, pwHash, `${garage.area}, ${garage.city}`]
      );
      await conn.query("INSERT IGNORE INTO user_profiles (user_id, preferred_language) VALUES (?, 'bn')", [newUserId]);
      await conn.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [newUserId]);

      await conn.query(
        `INSERT INTO mechanics
          (id, user_id, full_name, headline, phone, city, area, service_area_id, is_independent, is_available, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'draft')`,
        [
          newMechId,
          newUserId,
          fullName,
          roleTitle,
          phone,
          garage.city,
          garage.area,
          garage.service_area_id,
          0,
        ]
      );
      await conn.commit();
      mechanicRow = { id: newMechId, user_id: newUserId, full_name: fullName };
      mechanicUserId = newUserId;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const membershipId = `gmm-${Date.now()}-${crypto.randomInt(10, 99)}`;
  await pool.query(
    `INSERT INTO garage_mechanic_memberships
      (id, garage_id, mechanic_id, invited_by_user_id, role_title, status, invitation_note)
     VALUES (?, ?, ?, ?, ?, 'invited', ?)
     ON DUPLICATE KEY UPDATE
       role_title = VALUES(role_title),
       invitation_note = VALUES(invitation_note),
       status = IF(status = 'active', 'active', 'invited'),
       invited_by_user_id = VALUES(invited_by_user_id),
       responded_at = NULL`,
    [membershipId, garage.id, mechanicRow.id, ownerUserId, roleTitle, invitationNote]
  );

  await createNotification({
    userId: mechanicUserId,
    type: 'garage_membership',
    title: `Garage Team Invitation: ${garage.name}`,
    message: `${garage.name} (${garage.area}, ${garage.city}) invited you as "${roleTitle}". Review & respond from your Mechanic Dashboard.`,
    linkUrl: '/mechanic-dashboard?tab=invitations',
    referenceType: 'garage',
    referenceId: garage.id,
  });

  await logAuditAction({
    actorUserId: ownerUserId,
    actorRole: 'garage_owner',
    action: mode === 'register' ? 'GARAGE_REGISTERED_AND_INVITED_MECHANIC' : 'GARAGE_INVITED_MECHANIC',
    entityType: 'garage',
    entityId: garage.id,
    ipAddress,
    details: { mechanicId: mechanicRow.id, roleTitle },
  });

  return getOwnedGarageWorkspace(ownerUserId);
}

export async function removeGarageTeamMember(ownerUserId, membershipId, ipAddress = null) {
  const [[garage]] = await pool.query(
    'SELECT id, name FROM garages WHERE owner_user_id = ? ORDER BY created_at ASC LIMIT 1',
    [ownerUserId]
  );
  if (!garage) throw new AppError('Garage not found.', 404, 'GARAGE_NOT_FOUND');

  const [[membership]] = await pool.query(
    `SELECT gmm.*, m.user_id AS mechanic_user_id
     FROM garage_mechanic_memberships gmm
     INNER JOIN mechanics m ON m.id = gmm.mechanic_id
     WHERE gmm.id = ? AND gmm.garage_id = ? LIMIT 1`,
    [membershipId, garage.id]
  );
  if (!membership) throw new AppError('Team membership not found or unauthorized.', 404, 'MEMBERSHIP_NOT_FOUND');

  await pool.query("UPDATE garage_mechanic_memberships SET status = 'removed' WHERE id = ?", [membershipId]);

  await createNotification({
    userId: membership.mechanic_user_id,
    type: 'garage_membership',
    title: `Garage Roster Updated`,
    message: `Your membership with ${garage.name} was ended by the garage owner.`,
    linkUrl: '/mechanic-dashboard?tab=invitations',
    referenceType: 'garage',
    referenceId: garage.id,
  });

  await logAuditAction({
    actorUserId: ownerUserId,
    actorRole: 'garage_owner',
    action: 'GARAGE_REMOVED_MECHANIC',
    entityType: 'garage',
    entityId: garage.id,
    ipAddress,
    details: { membershipId, mechanicId: membership.mechanic_id },
  });

  return getOwnedGarageWorkspace(ownerUserId);
}
