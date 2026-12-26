import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { parseJsonArray } from '../utils/geo.js';
import { safeDeleteLocalUpload, validateUploadedImageContent } from '../utils/fileSecurity.js';
import { uploadPath } from '../middleware/upload.middleware.js';
import { logAuditAction } from './audit.service.js';
import { createNotification } from './notification.service.js';

function parseCompatibilityInput(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  let arr = raw;
  if (typeof raw === 'string') {
    try {
      arr = JSON.parse(raw);
    } catch {
      throw new AppError('Compatibility list must be valid JSON.', 400, 'VALIDATION_ERROR');
    }
  }
  if (!Array.isArray(arr)) {
    throw new AppError('Compatibility must be an array.', 400, 'VALIDATION_ERROR');
  }
  return arr
    .map((item) => ({
      brandName: String(item.brandName || '').trim(),
      modelName: String(item.modelName || '').trim(),
      yearFrom: item.yearFrom ? Number(item.yearFrom) : null,
      yearTo: item.yearTo ? Number(item.yearTo) : null,
      fitmentNotes: item.fitmentNotes ? String(item.fitmentNotes).trim().slice(0, 255) : null,
    }))
    .filter((c) => c.brandName && c.modelName);
}

function parseJsonOrCsvList(raw) {
  if (raw === undefined || raw === null) return null;
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim()).filter(Boolean);
  }
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      // fall through to CSV split
    }
  }
  return str.split(',').map((v) => v.trim()).filter(Boolean);
}

async function logFailedSuperAdminMutation({ actorUserId, entityType, entityId, ipAddress, reason, recordName = null }) {
  await logAuditAction({
    actorUserId,
    actorRole: 'super_admin',
    action: `${entityType.toUpperCase()}_UPDATE_FAILED`,
    entityType,
    entityId,
    ipAddress,
    details: {
      recordName,
      status: 'failed',
      reason: String(reason || 'Validation or authorization failure').slice(0, 250),
    },
  });
}

export async function getSuperAdminDbMetadata() {
  const [
    [categories],
    [brands],
    [merchants],
    [garages],
    [admins],
    [serviceCategories],
  ] = await Promise.all([
    pool.query('SELECT id, name, name_bn AS nameBn FROM product_categories ORDER BY name ASC'),
    pool.query('SELECT id, name, machine_category_id AS machineCategoryId FROM machine_brands ORDER BY name ASC'),
    pool.query('SELECT id, shop_name AS shopName, city FROM merchants ORDER BY shop_name ASC'),
    pool.query('SELECT id, name, city, area FROM garages ORDER BY name ASC'),
    pool.query("SELECT id, name, email, role FROM users WHERE role IN ('super_admin', 'admin') ORDER BY role DESC, name ASC"),
    pool.query('SELECT id, name FROM provider_service_categories ORDER BY name ASC'),
  ]);

  return {
    categories,
    brands,
    merchants,
    garages,
    admins,
    serviceCategories,
  };
}

export async function listAllRecordsSummarySuperAdmin({ search = '', limit = 8 } = {}) {
  const safeLimit = Math.max(2, Math.min(20, Number(limit) || 8));
  const term = String(search || '').trim();
  const like = `%${term}%`;

  const [
    [products],
    [garages],
    [mechanics],
    [users],
    [merchants],
    [bookings],
    [orders],
  ] = await Promise.all([
    pool.query(
      `SELECT p.id, p.name, p.price, p.approval_status AS status, p.updated_at,
              COALESCE(m.shop_name, u.name) AS ownerName, pc.name AS subLabel,
              (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS imageUrl
       FROM products p
       LEFT JOIN merchants m ON m.id = p.merchant_id
       LEFT JOIN users u ON u.id = p.seller_user_id
       LEFT JOIN product_categories pc ON pc.id = p.product_category_id
       ${term ? 'WHERE p.id LIKE ? OR p.name LIKE ? OR p.part_number LIKE ?' : ''}
       ORDER BY p.updated_at DESC LIMIT ?`,
      term ? [like, like, like, safeLimit] : [safeLimit]
    ),
    pool.query(
      `SELECT g.id, g.name, g.verification_status AS status, g.city AS subLabel, g.updated_at,
              g.logo_url AS imageUrl, u.name AS ownerName
       FROM garages g
       INNER JOIN users u ON u.id = g.owner_user_id
       ${term ? 'WHERE g.id LIKE ? OR g.name LIKE ? OR g.city LIKE ? OR g.area LIKE ?' : ''}
       ORDER BY g.updated_at DESC LIMIT ?`,
      term ? [like, like, like, like, safeLimit] : [safeLimit]
    ),
    pool.query(
      `SELECT m.id, m.full_name AS name, m.verification_status AS status, m.city AS subLabel, m.updated_at,
              m.profile_photo_url AS imageUrl, u.name AS ownerName
       FROM mechanics m
       INNER JOIN users u ON u.id = m.user_id
       ${term ? 'WHERE m.id LIKE ? OR m.full_name LIKE ? OR m.city LIKE ? OR m.area LIKE ?' : ''}
       ORDER BY m.updated_at DESC LIMIT ?`,
      term ? [like, like, like, like, safeLimit] : [safeLimit]
    ),
    pool.query(
      `SELECT id, name, role AS subLabel, IF(is_active = 1, 'active', 'suspended') AS status, avatar_url AS imageUrl, updated_at, email AS ownerName
       FROM users
       ${term ? 'WHERE id LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ?' : ''}
       ORDER BY updated_at DESC LIMIT ?`,
      term ? [like, like, like, like, safeLimit] : [safeLimit]
    ),
    pool.query(
      `SELECT m.id, m.shop_name AS name, m.city AS subLabel, m.approval_status AS status, m.image_url AS imageUrl, m.updated_at, u.name AS ownerName
       FROM merchants m
       INNER JOIN users u ON u.id = m.user_id
       ${term ? 'WHERE m.id LIKE ? OR m.shop_name LIKE ? OR m.city LIKE ?' : ''}
       ORDER BY m.updated_at DESC LIMIT ?`,
      term ? [like, like, like, safeLimit] : [safeLimit]
    ),
    pool.query(
      `SELECT sb.id, sb.booking_code AS name, sb.service_name_snapshot AS subLabel, sb.status, sb.updated_at, cu.name AS ownerName
       FROM service_bookings sb
       INNER JOIN users cu ON cu.id = sb.customer_user_id
       ${term ? 'WHERE sb.id LIKE ? OR sb.booking_code LIKE ? OR sb.service_name_snapshot LIKE ? OR cu.name LIKE ?' : ''}
       ORDER BY sb.updated_at DESC LIMIT ?`,
      term ? [like, like, like, like, safeLimit] : [safeLimit]
    ),
    pool.query(
      `SELECT o.id, o.id AS name, CONCAT('৳', o.total_amount, ' • ', o.shipping_city) AS subLabel, o.status, o.updated_at, u.name AS ownerName
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       ${term ? 'WHERE o.id LIKE ? OR u.name LIKE ? OR o.shipping_city LIKE ?' : ''}
       ORDER BY o.updated_at DESC LIMIT ?`,
      term ? [like, like, like, safeLimit] : [safeLimit]
    ),
  ]);

  const feed = [
    ...products.map((r) => ({ ...r, entityType: 'product', categoryLabel: 'Product', price: Number(r.price) })),
    ...garages.map((r) => ({ ...r, entityType: 'garage', categoryLabel: 'Garage' })),
    ...mechanics.map((r) => ({ ...r, entityType: 'mechanic', categoryLabel: 'Mechanic' })),
    ...users.map((r) => ({ ...r, entityType: 'user', categoryLabel: 'User' })),
    ...merchants.map((r) => ({ ...r, entityType: 'merchant', categoryLabel: 'Merchant' })),
    ...bookings.map((r) => ({ ...r, entityType: 'service_booking', categoryLabel: 'Booking' })),
    ...orders.map((r) => ({ ...r, entityType: 'order', categoryLabel: 'Order' })),
  ].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  return {
    items: feed,
    counts: {
      products: products.length,
      garages: garages.length,
      mechanics: mechanics.length,
      users: users.length,
      merchants: merchants.length,
      bookings: bookings.length,
      orders: orders.length,
    },
  };
}

export async function getProductDetailSuperAdmin(productId) {
  const [[row]] = await pool.query(
    `SELECT p.*, pc.name AS category_name, mb.name AS brand_name,
            inv.stock_quantity, inv.low_stock_threshold, inv.warehouse_location,
            m.shop_name AS merchant_name, u.name AS seller_name, u.email AS seller_email, u.phone AS seller_phone, u.role AS seller_role
     FROM products p
     LEFT JOIN product_categories pc ON pc.id = p.product_category_id
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN users u ON u.id = p.seller_user_id
     WHERE p.id = ? LIMIT 1`,
    [productId]
  );
  if (!row) throw new AppError('Product record not found.', 404, 'PRODUCT_NOT_FOUND');

  const [images] = await pool.query(
    'SELECT id, image_url AS imageUrl, is_primary AS isPrimary, sort_order AS sortOrder FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC',
    [productId]
  );
  const [compat] = await pool.query(
    'SELECT id, brand_name AS brandName, model_name AS modelName, year_from AS yearFrom, year_to AS yearTo, fitment_notes AS fitmentNotes FROM product_compatibility WHERE product_id = ? ORDER BY id ASC',
    [productId]
  );
  const [audit] = await pool.query(
    `SELECT al.id, al.action, al.actor_role, al.ip_address, al.details_json, al.created_at, u.name AS actor_name, u.email AS actor_email
     FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id
     WHERE al.entity_type = 'product' AND al.entity_id = ?
     ORDER BY al.created_at DESC, al.id DESC LIMIT 15`,
    [productId]
  );

  return {
    product: {
      id: row.id,
      name: row.name,
      nameBn: row.name_bn,
      description: row.description,
      partNumber: row.part_number,
      brandId: row.brand_id,
      brandName: row.brand_name || row.brand_id,
      categoryId: row.product_category_id,
      categoryName: row.category_name || row.product_category_id,
      machineType: row.machine_category_id,
      primaryModel: row.primary_model,
      condition: row.condition_type,
      price: Number(row.price),
      originalPrice: row.original_price ? Number(row.original_price) : null,
      stockCount: Number(row.stock_quantity ?? 0),
      lowStockThreshold: Number(row.low_stock_threshold ?? 5),
      warehouseLocation: row.warehouse_location || '',
      approvalStatus: row.approval_status,
      status: row.status,
      ownerName: row.merchant_name || row.seller_name,
      ownerEmail: row.seller_email,
      ownerPhone: row.seller_phone,
      ownerRole: row.seller_role,
      merchantId: row.merchant_id,
      primaryImage: images[0]?.imageUrl || null,
      images,
      compatibility: compat,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    recentAudit: audit.map((a) => ({
      id: a.id,
      action: a.action,
      actorName: a.actor_name,
      actorEmail: a.actor_email,
      actorRole: a.actor_role,
      ipAddress: a.ip_address,
      details: typeof a.details_json === 'string' ? JSON.parse(a.details_json) : a.details_json,
      createdAt: a.created_at,
    })),
  };
}

export async function updateProductSuperAdmin(productId, body = {}, imageFile = null, actorUserId, ipAddress = null) {
  let verifiedNewImageUrl = null;
  if (imageFile) {
    try {
      if (!imageFile.filename || !imageFile.path) {
        throw new AppError('Invalid uploaded image metadata.', 400, 'INVALID_UPLOAD_FILE');
      }
      const sig = await validateUploadedImageContent(imageFile, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
      if (!sig || sig.mime !== 'image/jpeg') {
        await safeDeleteLocalUpload(`/uploads/${imageFile.filename}`, uploadPath);
        throw new AppError('Only valid JPG/JPEG product images are allowed.', 400, 'INVALID_FILE_TYPE');
      }
      verifiedNewImageUrl = `/uploads/${imageFile.filename}`;
    } catch (err) {
      await logFailedSuperAdminMutation({
        actorUserId,
        entityType: 'product',
        entityId: productId,
        ipAddress,
        reason: err.message,
      });
      throw err;
    }
  }

  const conn = await pool.getConnection();
  let oldPrimaryImageUrl = null;

  try {
    await conn.beginTransaction();

    const [[existing]] = await conn.query(
      `SELECT p.*, inv.stock_quantity,
              (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
       FROM products p
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE p.id = ? LIMIT 1 FOR UPDATE`,
      [productId]
    );
    if (!existing) {
      throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    }

    oldPrimaryImageUrl = existing.primary_image || null;

    const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
    const nextDesc = body.description !== undefined ? String(body.description).trim() : existing.description;
    const nextBrandId = body.brandId !== undefined ? String(body.brandId).trim() : existing.brand_id;
    const nextCategoryId = body.categoryId !== undefined ? String(body.categoryId).trim() : existing.product_category_id;
    const nextPrice = body.price !== undefined && body.price !== '' ? Number(body.price) : Number(existing.price);
    const nextStock =
      body.stockCount !== undefined && body.stockCount !== ''
        ? Number(body.stockCount)
        : Number(existing.stock_quantity ?? 0);
    const nextApproval =
      body.approvalStatus !== undefined ? String(body.approvalStatus).trim().toLowerCase() : existing.approval_status;
    const nextStatus = body.status !== undefined ? String(body.status).trim().toLowerCase() : existing.status;

    if (!nextName || nextName.length < 3 || nextName.length > 200) {
      throw new AppError('Product name must be between 3 and 200 characters.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isFinite(nextPrice) || nextPrice < 0 || nextPrice > 10000000) {
      throw new AppError('Product price must be a valid non-negative number in BDT.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(nextStock) || nextStock < 0 || nextStock > 100000) {
      throw new AppError('Inventory stock must be a valid whole number (0–100000).', 400, 'VALIDATION_ERROR');
    }
    if (!['pending', 'approved', 'rejected'].includes(nextApproval)) {
      throw new AppError('Invalid approval status.', 400, 'VALIDATION_ERROR');
    }
    if (!['active', 'draft', 'archived'].includes(nextStatus)) {
      throw new AppError('Invalid product listing status.', 400, 'VALIDATION_ERROR');
    }

    if (nextCategoryId && nextCategoryId !== existing.product_category_id) {
      const [[cat]] = await conn.query('SELECT id FROM product_categories WHERE id = ? LIMIT 1', [nextCategoryId]);
      if (!cat) throw new AppError('Selected automotive category was not found.', 400, 'INVALID_CATEGORY');
    }
    if (nextBrandId && nextBrandId !== existing.brand_id) {
      const [[br]] = await conn.query('SELECT id FROM machine_brands WHERE id = ? LIMIT 1', [nextBrandId]);
      if (!br) throw new AppError('Selected brand was not found.', 400, 'INVALID_BRAND');
    }

    const [prevCompatRows] = await conn.query(
      'SELECT brand_name AS brandName, model_name AS modelName, year_from AS yearFrom, year_to AS yearTo, fitment_notes AS fitmentNotes FROM product_compatibility WHERE product_id = ? ORDER BY id ASC',
      [productId]
    );
    const parsedCompat = parseCompatibilityInput(body.compatibility);

    await conn.query(
      `UPDATE products
       SET name = ?, description = ?, brand_id = ?, product_category_id = ?, price = ?, approval_status = ?, status = ?, updated_at = NOW()
       WHERE id = ?`,
      [nextName, nextDesc, nextBrandId, nextCategoryId, nextPrice, nextApproval, nextStatus, productId]
    );

    const oldStock = Number(existing.stock_quantity ?? 0);
    if (nextStock !== oldStock) {
      await conn.query(
        `INSERT INTO inventory (product_id, sku, stock_quantity, low_stock_threshold, in_stock)
         VALUES (?, ?, ?, 5, IF(? > 0, 1, 0))
         ON DUPLICATE KEY UPDATE stock_quantity = VALUES(stock_quantity), in_stock = VALUES(in_stock)`,
        [productId, `PB-${productId.slice(-8)}`, nextStock, nextStock]
      );
      await conn.query(
        `INSERT INTO inventory_movements (product_id, actor_user_id, movement_type, quantity_change, previous_quantity, new_quantity, reference_type, reference_id, note)
         VALUES (?, ?, 'manual_adjustment', ?, ?, ?, 'super_admin_edit', ?, 'Super Admin DB Manager adjustment')`,
        [productId, actorUserId, nextStock - oldStock, oldStock, nextStock, productId]
      );
    }

    if (parsedCompat !== null) {
      await conn.query('DELETE FROM product_compatibility WHERE product_id = ?', [productId]);
      for (const c of parsedCompat) {
        await conn.query(
          `INSERT INTO product_compatibility (product_id, brand_name, model_name, year_from, year_to, fitment_notes, is_verified)
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [productId, c.brandName, c.modelName, c.yearFrom, c.yearTo, c.fitmentNotes]
        );
      }
    }

    if (verifiedNewImageUrl) {
      await conn.query('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
      await conn.query(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, 1, 0)',
        [productId, verifiedNewImageUrl]
      );
    }

    // Build exact field-level diff for immutable audit log
    const prevVals = {};
    const newVals = {};
    const track = (key, a, b) => {
      if (String(a ?? '') !== String(b ?? '')) {
        prevVals[key] = a ?? '';
        newVals[key] = b ?? '';
      }
    };
    track('name', existing.name, nextName);
    track('description', existing.description, nextDesc);
    track('brandId', existing.brand_id, nextBrandId);
    track('categoryId', existing.product_category_id, nextCategoryId);
    track('price', Number(existing.price), nextPrice);
    track('stockCount', oldStock, nextStock);
    track('approvalStatus', existing.approval_status, nextApproval);
    track('status', existing.status, nextStatus);
    if (parsedCompat !== null && JSON.stringify(prevCompatRows) !== JSON.stringify(parsedCompat)) {
      prevVals.compatibilityCount = prevCompatRows.length;
      newVals.compatibilityCount = parsedCompat.length;
    }
    if (verifiedNewImageUrl) {
      prevVals.image = oldPrimaryImageUrl || 'none';
      newVals.image = verifiedNewImageUrl;
    }

    const onlyImage = Boolean(verifiedNewImageUrl && Object.keys(newVals).length === 1 && newVals.image);
    const onlyStatus = Boolean(!verifiedNewImageUrl && Object.keys(newVals).length === 1 && newVals.approvalStatus);
    const actionName = onlyImage ? 'IMAGE_UPDATE' : onlyStatus ? 'STATUS_UPDATE' : 'UPDATE';

    await logAuditAction(
      {
        actorUserId,
        actorRole: 'super_admin',
        action: actionName,
        entityType: 'product',
        entityId: productId,
        ipAddress,
        details: {
          recordName: nextName,
          previousValues: prevVals,
          newValues: newVals,
          imageChanges: verifiedNewImageUrl ? { previousImage: oldPrimaryImageUrl, newImage: verifiedNewImageUrl } : null,
          status: 'success',
        },
      },
      conn
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (verifiedNewImageUrl) {
      await safeDeleteLocalUpload(verifiedNewImageUrl, uploadPath);
    }
    await logFailedSuperAdminMutation({
      actorUserId,
      entityType: 'product',
      entityId: productId,
      ipAddress,
      reason: err.message,
      recordName: body?.name || null,
    });
    throw err;
  } finally {
    conn.release();
  }

  if (verifiedNewImageUrl && oldPrimaryImageUrl && oldPrimaryImageUrl !== verifiedNewImageUrl) {
    await safeDeleteLocalUpload(oldPrimaryImageUrl, uploadPath);
  }

  return getProductDetailSuperAdmin(productId);
}

export async function listGaragesSuperAdmin({
  page = 1,
  limit = 20,
  search = '',
  location = '',
  verificationStatus = '',
  activeFilter = '',
  serviceCategory = '',
  range = 'all',
  startDate = '',
  endDate = '',
  sortBy = 'updated_at',
  sortDir = 'desc',
} = {}) {
  const where = ['1=1'];
  const params = [];

  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(g.id LIKE ? OR g.name LIKE ? OR g.city LIKE ? OR g.area LIKE ? OR g.contact_phone LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like, like, like, like, like);
  }
  if (location) {
    const likeLoc = `%${location.trim()}%`;
    where.push('(g.city LIKE ? OR g.area LIKE ? OR g.address LIKE ?)');
    params.push(likeLoc, likeLoc, likeLoc);
  }
  if (verificationStatus) {
    where.push('g.verification_status = ?');
    params.push(verificationStatus);
  }
  if (activeFilter === 'active') where.push('g.is_active = 1');
  else if (activeFilter === 'inactive') where.push('g.is_active = 0');

  if (serviceCategory) {
    where.push('EXISTS (SELECT 1 FROM garage_services gs2 WHERE gs2.garage_id = g.id AND gs2.category_id = ?)');
    params.push(serviceCategory);
  }
  if (range === 'today') where.push('DATE(g.updated_at) = CURDATE()');
  else if (range === '7d') where.push('g.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
  else if (range === '30d') where.push('g.updated_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)');
  else if (range === 'custom' && startDate && endDate) {
    where.push('DATE(g.updated_at) BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }

  const SORT_MAP = {
    updated_at: 'g.updated_at',
    created_at: 'g.created_at',
    name: 'g.name',
    city: 'g.city',
    verification_status: 'g.verification_status',
  };
  const orderCol = SORT_MAP[sortBy] || 'g.updated_at';
  const orderDir = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(
    `SELECT COUNT(*) AS total FROM garages g INNER JOIN users u ON u.id = g.owner_user_id ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT g.*, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
     FROM garages g
     INNER JOIN users u ON u.id = g.owner_user_id
     ${whereSql}
     ORDER BY ${orderCol} ${orderDir}
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const garageIds = rows.map((r) => r.id);
  const servicesByGarage = new Map();
  if (garageIds.length > 0) {
    const [svcRows] = await pool.query(
      `SELECT id, garage_id, category_id, machine_category_id, service_name, pricing_type, price, estimated_duration_mins, is_available
       FROM garage_services WHERE garage_id IN (${garageIds.map(() => '?').join(', ')}) ORDER BY service_name ASC`,
      garageIds
    );
    for (const s of svcRows) {
      if (!servicesByGarage.has(s.garage_id)) servicesByGarage.set(s.garage_id, []);
      servicesByGarage.get(s.garage_id).push({
        id: s.id,
        categoryId: s.category_id,
        machineCategoryId: s.machine_category_id,
        serviceName: s.service_name,
        pricingType: s.pricing_type,
        price: s.price !== null ? Number(s.price) : null,
        estimatedDurationMins: s.estimated_duration_mins,
        isAvailable: Boolean(s.is_available),
      });
    }
  }

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description || '',
      logoUrl: g.logo_url || g.cover_image_url || null,
      coverImageUrl: g.cover_image_url || null,
      ownerUserId: g.owner_user_id,
      ownerName: g.owner_name,
      ownerEmail: g.owner_email,
      ownerPhone: g.owner_phone,
      contactPhone: g.contact_phone,
      contactEmail: g.contact_email,
      address: g.address,
      city: g.city,
      area: g.area,
      latitude: g.latitude !== null ? Number(g.latitude) : null,
      longitude: g.longitude !== null ? Number(g.longitude) : null,
      openingHours: g.opening_hours || '',
      facilities: parseJsonArray(g.facilities_json),
      supportedCategories: parseJsonArray(g.supported_categories_json),
      supportedBrands: parseJsonArray(g.supported_brands_json),
      verificationStatus: g.verification_status,
      verificationNotes: g.verification_notes || '',
      isActive: Boolean(g.is_active),
      rating: Number(g.rating || 0),
      reviewsCount: Number(g.reviews_count || 0),
      services: servicesByGarage.get(g.id) || [],
      createdAt: g.created_at,
      updatedAt: g.updated_at,
    })),
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function getGarageDetailSuperAdmin(garageId) {
  const res = await listGaragesSuperAdmin({ page: 1, limit: 1, search: garageId });
  const garage = res.items.find((g) => g.id === garageId);
  if (!garage) {
    // Fallback direct query in case ID didn't match top 1 search
    const [[row]] = await pool.query(
      `SELECT g.*, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
       FROM garages g INNER JOIN users u ON u.id = g.owner_user_id WHERE g.id = ? LIMIT 1`,
      [garageId]
    );
    if (!row) throw new AppError('Garage record not found.', 404, 'GARAGE_NOT_FOUND');
    const [svcRows] = await pool.query('SELECT * FROM garage_services WHERE garage_id = ?', [garageId]);
    const [audit] = await pool.query(
      `SELECT al.*, u.name AS actor_name, u.email AS actor_email FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id WHERE al.entity_type = 'garage' AND al.entity_id = ? ORDER BY al.created_at DESC, al.id DESC LIMIT 15`,
      [garageId]
    );
    return {
      garage: {
        id: row.id,
        name: row.name,
        description: row.description || '',
        logoUrl: row.logo_url || row.cover_image_url || null,
        coverImageUrl: row.cover_image_url || null,
        ownerUserId: row.owner_user_id,
        ownerName: row.owner_name,
        ownerEmail: row.owner_email,
        ownerPhone: row.owner_phone,
        contactPhone: row.contact_phone,
        contactEmail: row.contact_email,
        address: row.address,
        city: row.city,
        area: row.area,
        latitude: row.latitude !== null ? Number(row.latitude) : null,
        longitude: row.longitude !== null ? Number(row.longitude) : null,
        openingHours: row.opening_hours || '',
        verificationStatus: row.verification_status,
        verificationNotes: row.verification_notes || '',
        isActive: Boolean(row.is_active),
        services: svcRows.map((s) => ({
          id: s.id,
          categoryId: s.category_id,
          serviceName: s.service_name,
          pricingType: s.pricing_type,
          price: s.price !== null ? Number(s.price) : null,
          isAvailable: Boolean(s.is_available),
        })),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
      recentAudit: audit.map((a) => ({
        id: a.id,
        action: a.action,
        actorName: a.actor_name,
        actorEmail: a.actor_email,
        details: typeof a.details_json === 'string' ? JSON.parse(a.details_json) : a.details_json,
        createdAt: a.created_at,
      })),
    };
  }
  const [audit] = await pool.query(
    `SELECT al.*, u.name AS actor_name, u.email AS actor_email FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id WHERE al.entity_type = 'garage' AND al.entity_id = ? ORDER BY al.created_at DESC, al.id DESC LIMIT 15`,
    [garageId]
  );
  return {
    garage,
    recentAudit: audit.map((a) => ({
      id: a.id,
      action: a.action,
      actorName: a.actor_name,
      actorEmail: a.actor_email,
      details: typeof a.details_json === 'string' ? JSON.parse(a.details_json) : a.details_json,
      createdAt: a.created_at,
    })),
  };
}

export async function updateGarageSuperAdmin(garageId, body = {}, imageFile = null, actorUserId, ipAddress = null) {
  let verifiedNewImageUrl = null;
  if (imageFile) {
    try {
      if (!imageFile.filename || !imageFile.path) {
        throw new AppError('Invalid uploaded image metadata.', 400, 'INVALID_UPLOAD_FILE');
      }
      await validateUploadedImageContent(imageFile, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
      verifiedNewImageUrl = `/uploads/providers/${imageFile.filename}`;
    } catch (err) {
      await logFailedSuperAdminMutation({
        actorUserId,
        entityType: 'garage',
        entityId: garageId,
        ipAddress,
        reason: err.message,
      });
      throw err;
    }
  }

  const conn = await pool.getConnection();
  let oldImageUrl = null;
  let garageStatusChanged = null;

  try {
    await conn.beginTransaction();
    const [[existing]] = await conn.query(
      `SELECT g.*, u.name AS owner_name, u.phone AS owner_phone
       FROM garages g INNER JOIN users u ON u.id = g.owner_user_id
       WHERE g.id = ? LIMIT 1 FOR UPDATE`,
      [garageId]
    );
    if (!existing) throw new AppError('Garage not found.', 404, 'GARAGE_NOT_FOUND');

    oldImageUrl = existing.logo_url || existing.cover_image_url || null;

    const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
    const nextDesc = body.description !== undefined ? String(body.description).trim() : existing.description;
    const nextContactPhone = body.contactPhone !== undefined ? String(body.contactPhone).trim() : existing.contact_phone;
    const nextContactEmail = body.contactEmail !== undefined ? String(body.contactEmail).trim() : existing.contact_email;
    const nextAddress = body.address !== undefined ? String(body.address).trim() : existing.address;
    const nextCity = body.city !== undefined ? String(body.city).trim() : existing.city;
    const nextArea = body.area !== undefined ? String(body.area).trim() : existing.area;
    const nextHours = body.openingHours !== undefined ? String(body.openingHours).trim() : existing.opening_hours;
    const nextLat = body.latitude !== undefined && body.latitude !== '' ? Number(body.latitude) : (existing.latitude !== null ? Number(existing.latitude) : null);
    const nextLng = body.longitude !== undefined && body.longitude !== '' ? Number(body.longitude) : (existing.longitude !== null ? Number(existing.longitude) : null);
    const nextVerStatus =
      body.verificationStatus !== undefined ? String(body.verificationStatus).trim().toLowerCase() : existing.verification_status;
    const nextVerNotes =
      body.verificationNotes !== undefined ? String(body.verificationNotes).trim() : existing.verification_notes;
    let nextActive = body.isActive !== undefined ? (String(body.isActive) === 'true' || body.isActive === true ? 1 : 0) : existing.is_active;
    if (nextVerStatus === 'suspended') {
      nextActive = 0;
    } else if (nextVerStatus === 'approved' && existing.verification_status !== 'approved' && body.isActive === undefined) {
      nextActive = 1;
    }
    const nextOwnerName = body.ownerName !== undefined ? String(body.ownerName).trim() : existing.owner_name;
    const nextOwnerPhone = body.ownerPhone !== undefined ? String(body.ownerPhone).trim() : existing.owner_phone;

    if (!nextName || nextName.length < 3) {
      throw new AppError('Garage name must be at least 3 characters.', 400, 'VALIDATION_ERROR');
    }
    if (!['draft', 'pending', 'approved', 'rejected', 'suspended'].includes(nextVerStatus)) {
      throw new AppError('Invalid verification status.', 400, 'VALIDATION_ERROR');
    }
    if ((nextLat !== null && !Number.isFinite(nextLat)) || (nextLng !== null && !Number.isFinite(nextLng))) {
      throw new AppError('Coordinates must be valid decimal numbers.', 400, 'VALIDATION_ERROR');
    }

    const nextLogo = verifiedNewImageUrl || existing.logo_url;
    await conn.query(
      `UPDATE garages
       SET name = ?, description = ?, contact_phone = ?, contact_email = ?,
           address = ?, city = ?, area = ?, latitude = ?, longitude = ?,
           opening_hours = ?, verification_status = ?, verification_notes = ?,
           verified_by = IF(? != ?, ?, verified_by),
           verified_at = IF(? = 'approved' AND verified_at IS NULL, NOW(), verified_at),
           is_active = ?, logo_url = ?, updated_at = NOW()
       WHERE id = ?`,
      [
        nextName,
        nextDesc,
        nextContactPhone,
        nextContactEmail,
        nextAddress,
        nextCity,
        nextArea,
        nextLat,
        nextLng,
        nextHours,
        nextVerStatus,
        nextVerNotes,
        nextVerStatus,
        existing.verification_status,
        actorUserId,
        nextVerStatus,
        nextActive,
        nextLogo,
        garageId,
      ]
    );

    if (nextOwnerName !== existing.owner_name || nextOwnerPhone !== existing.owner_phone) {
      await conn.query('UPDATE users SET name = ?, phone = ? WHERE id = ?', [
        nextOwnerName,
        nextOwnerPhone,
        existing.owner_user_id,
      ]);
    }
    if (nextVerStatus !== existing.verification_status) {
      garageStatusChanged = nextVerStatus;
      if (nextVerStatus === 'approved') {
        await conn.query('UPDATE users SET is_verified = 1 WHERE id = ?', [existing.owner_user_id]);
      } else if (nextVerStatus === 'suspended') {
        await conn.query('UPDATE users SET is_verified = 0 WHERE id = ?', [existing.owner_user_id]);
      }
    }

    let servicesDiff = null;
    if (body.services !== undefined) {
      const parsedServices = typeof body.services === 'string' ? JSON.parse(body.services) : body.services;
      if (Array.isArray(parsedServices)) {
        for (const s of parsedServices) {
          if (s.id) {
            await conn.query(
              `UPDATE garage_services SET service_name = ?, price = ?, is_available = ? WHERE id = ? AND garage_id = ?`,
              [String(s.serviceName).trim(), s.price !== '' && s.price !== null ? Number(s.price) : null, s.isAvailable ? 1 : 0, s.id, garageId]
            );
          } else if (s.serviceName && String(s.serviceName).trim().length >= 3) {
            await conn.query(
              `INSERT INTO garage_services (id, garage_id, category_id, service_name, pricing_type, price, estimated_duration_mins, is_available)
               VALUES (?, ?, ?, ?, 'fixed', ?, 60, 1)`,
              [
                `gs-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`,
                garageId,
                s.categoryId || 'svc-periodic',
                String(s.serviceName).trim(),
                s.price !== '' && s.price !== null ? Number(s.price) : null,
              ]
            );
          }
        }
        servicesDiff = `${parsedServices.length} service entries checked`;
      }
    }

    const prevVals = {};
    const newVals = {};
    const track = (k, a, b) => {
      if (String(a ?? '') !== String(b ?? '')) {
        prevVals[k] = a ?? '';
        newVals[k] = b ?? '';
      }
    };
    track('name', existing.name, nextName);
    track('ownerName', existing.owner_name, nextOwnerName);
    track('contactPhone', existing.contact_phone, nextContactPhone);
    track('address', existing.address, nextAddress);
    track('city', existing.city, nextCity);
    track('area', existing.area, nextArea);
    track('openingHours', existing.opening_hours, nextHours);
    track('verificationStatus', existing.verification_status, nextVerStatus);
    track('isActive', Boolean(existing.is_active), Boolean(nextActive));
    if (servicesDiff) newVals.services = servicesDiff;
    if (verifiedNewImageUrl) {
      prevVals.image = oldImageUrl || 'none';
      newVals.image = verifiedNewImageUrl;
    }

    const onlyImg = Boolean(verifiedNewImageUrl && Object.keys(newVals).length === 1 && newVals.image);
    const onlyStatus = Boolean(!verifiedNewImageUrl && Object.keys(newVals).length === 1 && newVals.verificationStatus);
    const actionName = onlyImg ? 'IMAGE_UPDATE' : onlyStatus ? 'STATUS_UPDATE' : 'UPDATE';

    await logAuditAction(
      {
        actorUserId,
        actorRole: 'super_admin',
        action: actionName,
        entityType: 'garage',
        entityId: garageId,
        ipAddress,
        details: {
          recordName: nextName,
          previousValues: prevVals,
          newValues: newVals,
          imageChanges: verifiedNewImageUrl ? { previousImage: oldImageUrl, newImage: verifiedNewImageUrl } : null,
          status: 'success',
        },
      },
      conn
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (verifiedNewImageUrl) {
      await safeDeleteLocalUpload(verifiedNewImageUrl, uploadPath);
    }
    await logFailedSuperAdminMutation({
      actorUserId,
      entityType: 'garage',
      entityId: garageId,
      ipAddress,
      reason: err.message,
      recordName: body?.name || null,
    });
    throw err;
  } finally {
    conn.release();
  }

  if (verifiedNewImageUrl && oldImageUrl && oldImageUrl !== verifiedNewImageUrl) {
    await safeDeleteLocalUpload(oldImageUrl, uploadPath);
  }

  // Notify garage owner when Super Admin changes verification status via Database Management
  const finalGarageDetail = await getGarageDetailSuperAdmin(garageId);
  if (garageStatusChanged && finalGarageDetail?.garage) {
    await createNotification({
      userId: finalGarageDetail.garage.ownerUserId,
      type: 'provider_verification',
      title: `Garage Verification: ${garageStatusChanged.toUpperCase()}`,
      message:
        garageStatusChanged === 'approved'
          ? `Congratulations! "${finalGarageDetail.garage.name}" is now verified and visible on PartsBondhu Garages.`
          : `Verification status for "${finalGarageDetail.garage.name}" changed to ${garageStatusChanged}.${body.verificationNotes ? ` Note: ${body.verificationNotes}` : ''}`,
      linkUrl: '/garage-dashboard',
      referenceType: 'garage',
      referenceId: garageId,
    }).catch(() => {});
  }

  return finalGarageDetail;
}

export async function listMechanicsSuperAdmin({
  page = 1,
  limit = 20,
  search = '',
  location = '',
  garageId = '',
  skill = '',
  minExperience = '',
  maxExperience = '',
  availability = '',
  verificationStatus = '',
  range = 'all',
  startDate = '',
  endDate = '',
  sortBy = 'updated_at',
  sortDir = 'desc',
} = {}) {
  const where = ['1=1'];
  const params = [];

  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(m.id LIKE ? OR m.full_name LIKE ? OR m.headline LIKE ? OR m.city LIKE ? OR m.area LIKE ? OR m.phone LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like, like, like, like, like);
  }
  if (location) {
    const likeLoc = `%${location.trim()}%`;
    where.push('(m.city LIKE ? OR m.area LIKE ?)');
    params.push(likeLoc, likeLoc);
  }
  if (garageId) {
    where.push("EXISTS (SELECT 1 FROM garage_mechanic_memberships gmm WHERE gmm.mechanic_id = m.id AND gmm.garage_id = ? AND gmm.status = 'active')");
    params.push(garageId);
  }
  if (skill) {
    where.push('(EXISTS (SELECT 1 FROM mechanic_skills ms WHERE ms.mechanic_id = m.id AND ms.skill_name LIKE ?) OR m.headline LIKE ?)');
    params.push(`%${skill.trim()}%`, `%${skill.trim()}%`);
  }
  if (minExperience !== '' && Number.isFinite(Number(minExperience))) {
    where.push('m.experience_years >= ?');
    params.push(Number(minExperience));
  }
  if (maxExperience !== '' && Number.isFinite(Number(maxExperience))) {
    where.push('m.experience_years <= ?');
    params.push(Number(maxExperience));
  }
  if (availability === 'available') where.push('m.is_available = 1');
  else if (availability === 'unavailable') where.push('m.is_available = 0');
  if (verificationStatus) {
    where.push('m.verification_status = ?');
    params.push(verificationStatus);
  }
  if (range === 'today') where.push('DATE(m.updated_at) = CURDATE()');
  else if (range === '7d') where.push('m.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
  else if (range === '30d') where.push('m.updated_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)');
  else if (range === 'custom' && startDate && endDate) {
    where.push('DATE(m.updated_at) BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }

  const SORT_MAP = {
    updated_at: 'm.updated_at',
    created_at: 'm.created_at',
    full_name: 'm.full_name',
    experience_years: 'm.experience_years',
    verification_status: 'm.verification_status',
  };
  const orderCol = SORT_MAP[sortBy] || 'm.updated_at';
  const orderDir = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(
    `SELECT COUNT(*) AS total FROM mechanics m INNER JOIN users u ON u.id = m.user_id ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT m.*, u.name AS account_name, u.email AS account_email,
            gmm.garage_id AS associated_garage_id, g.name AS associated_garage_name
     FROM mechanics m
     INNER JOIN users u ON u.id = m.user_id
     LEFT JOIN garage_mechanic_memberships gmm ON gmm.mechanic_id = m.id AND gmm.status = 'active'
     LEFT JOIN garages g ON g.id = gmm.garage_id
     ${whereSql}
     ORDER BY ${orderCol} ${orderDir}
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const mechIds = rows.map((r) => r.id);
  const skillsByMech = new Map();
  if (mechIds.length > 0) {
    const [skillRows] = await pool.query(
      `SELECT id, mechanic_id, category_id, skill_name, proficiency_level, years_experience, pricing_type, base_fee
       FROM mechanic_skills WHERE mechanic_id IN (${mechIds.map(() => '?').join(', ')}) ORDER BY id ASC`,
      mechIds
    );
    for (const s of skillRows) {
      if (!skillsByMech.has(s.mechanic_id)) skillsByMech.set(s.mechanic_id, []);
      skillsByMech.get(s.mechanic_id).push({
        id: s.id,
        categoryId: s.category_id,
        skillName: s.skill_name,
        proficiencyLevel: s.proficiency_level,
        yearsExperience: Number(s.years_experience || 0),
        pricingType: s.pricing_type,
        baseFee: s.base_fee !== null ? Number(s.base_fee) : null,
      });
    }
  }

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((m) => ({
      id: m.id,
      userId: m.user_id,
      accountName: m.account_name,
      accountEmail: m.account_email,
      fullName: m.full_name,
      profilePhotoUrl: m.profile_photo_url || null,
      headline: m.headline || '',
      bio: m.bio || '',
      experienceYears: Number(m.experience_years || 0),
      phone: m.phone,
      city: m.city,
      area: m.area,
      isIndependent: Boolean(m.is_independent),
      isAvailable: Boolean(m.is_available),
      verificationStatus: m.verification_status,
      verificationNotes: m.verification_notes || '',
      associatedGarageId: m.associated_garage_id || null,
      associatedGarageName: m.associated_garage_name || null,
      supportedBrands: parseJsonArray(m.supported_brands_json),
      qualifications: parseJsonArray(m.qualifications_json),
      skills: skillsByMech.get(m.id) || [],
      rating: Number(m.rating || 0),
      reviewsCount: Number(m.reviews_count || 0),
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    })),
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function getMechanicDetailSuperAdmin(mechanicId) {
  const [[row]] = await pool.query(
    `SELECT m.*, u.name AS account_name, u.email AS account_email,
            gmm.garage_id AS associated_garage_id, g.name AS associated_garage_name
     FROM mechanics m
     INNER JOIN users u ON u.id = m.user_id
     LEFT JOIN garage_mechanic_memberships gmm ON gmm.mechanic_id = m.id AND gmm.status = 'active'
     LEFT JOIN garages g ON g.id = gmm.garage_id
     WHERE m.id = ? LIMIT 1`,
    [mechanicId]
  );
  if (!row) throw new AppError('Mechanic record not found.', 404, 'MECHANIC_NOT_FOUND');

  const [skills] = await pool.query('SELECT * FROM mechanic_skills WHERE mechanic_id = ? ORDER BY id ASC', [mechanicId]);
  const [audit] = await pool.query(
    `SELECT al.*, u.name AS actor_name, u.email AS actor_email
     FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id
     WHERE al.entity_type = 'mechanic' AND al.entity_id = ?
     ORDER BY al.created_at DESC, al.id DESC LIMIT 15`,
    [mechanicId]
  );

  return {
    mechanic: {
      id: row.id,
      userId: row.user_id,
      accountName: row.account_name,
      accountEmail: row.account_email,
      fullName: row.full_name,
      profilePhotoUrl: row.profile_photo_url || null,
      headline: row.headline || '',
      bio: row.bio || '',
      experienceYears: Number(row.experience_years || 0),
      phone: row.phone,
      city: row.city,
      area: row.area,
      isIndependent: Boolean(row.is_independent),
      isAvailable: Boolean(row.is_available),
      verificationStatus: row.verification_status,
      verificationNotes: row.verification_notes || '',
      associatedGarageId: row.associated_garage_id || null,
      associatedGarageName: row.associated_garage_name || null,
      supportedBrands: parseJsonArray(row.supported_brands_json),
      qualifications: parseJsonArray(row.qualifications_json),
      skills: skills.map((s) => ({
        id: s.id,
        categoryId: s.category_id,
        skillName: s.skill_name,
        proficiencyLevel: s.proficiency_level,
        yearsExperience: Number(s.years_experience || 0),
        baseFee: s.base_fee !== null ? Number(s.base_fee) : null,
      })),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    recentAudit: audit.map((a) => ({
      id: a.id,
      action: a.action,
      actorName: a.actor_name,
      actorEmail: a.actor_email,
      details: typeof a.details_json === 'string' ? JSON.parse(a.details_json) : a.details_json,
      createdAt: a.created_at,
    })),
  };
}

export async function updateMechanicSuperAdmin(mechanicId, body = {}, imageFile = null, actorUserId, ipAddress = null) {
  let verifiedNewPhotoUrl = null;
  if (imageFile) {
    try {
      if (!imageFile.filename || !imageFile.path) {
        throw new AppError('Invalid uploaded image metadata.', 400, 'INVALID_UPLOAD_FILE');
      }
      await validateUploadedImageContent(imageFile, { allowGif: false, maxBytes: 5 * 1024 * 1024 });
      verifiedNewPhotoUrl = `/uploads/providers/${imageFile.filename}`;
    } catch (err) {
      await logFailedSuperAdminMutation({
        actorUserId,
        entityType: 'mechanic',
        entityId: mechanicId,
        ipAddress,
        reason: err.message,
      });
      throw err;
    }
  }

  const conn = await pool.getConnection();
  let oldPhotoUrl = null;
  let mechStatusChanged = null;

  try {
    await conn.beginTransaction();

    const [[existing]] = await conn.query(
      `SELECT m.*, gmm.garage_id AS associated_garage_id, g.name AS associated_garage_name
       FROM mechanics m
       LEFT JOIN garage_mechanic_memberships gmm ON gmm.mechanic_id = m.id AND gmm.status = 'active'
       LEFT JOIN garages g ON g.id = gmm.garage_id
       WHERE m.id = ? LIMIT 1 FOR UPDATE`,
      [mechanicId]
    );
    if (!existing) throw new AppError('Mechanic not found.', 404, 'MECHANIC_NOT_FOUND');

    oldPhotoUrl = existing.profile_photo_url || null;

    const nextFullName = body.fullName !== undefined ? String(body.fullName).trim() : existing.full_name;
    const nextHeadline = body.headline !== undefined ? String(body.headline).trim() : existing.headline;
    const nextBio = body.bio !== undefined ? String(body.bio).trim() : existing.bio;
    const nextExp =
      body.experienceYears !== undefined && body.experienceYears !== ''
        ? Number(body.experienceYears)
        : Number(existing.experience_years || 0);
    const nextPhone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
    const nextCity = body.city !== undefined ? String(body.city).trim() : existing.city;
    const nextArea = body.area !== undefined ? String(body.area).trim() : existing.area;
    let nextAvail =
      body.isAvailable !== undefined
        ? (String(body.isAvailable) === 'true' || body.isAvailable === true ? 1 : 0)
        : existing.is_available;
    const nextVerStatus =
      body.verificationStatus !== undefined ? String(body.verificationStatus).trim().toLowerCase() : existing.verification_status;
    if (nextVerStatus === 'suspended') {
      nextAvail = 0;
    }
    const nextVerNotes =
      body.verificationNotes !== undefined ? String(body.verificationNotes).trim() : existing.verification_notes;
    const nextBrands =
      body.supportedBrands !== undefined ? parseJsonOrCsvList(body.supportedBrands) : parseJsonArray(existing.supported_brands_json);

    if (!nextFullName || nextFullName.length < 3) {
      throw new AppError('Mechanic name must be at least 3 characters.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(nextExp) || nextExp < 0 || nextExp > 70) {
      throw new AppError('Experience years must be between 0 and 70.', 400, 'VALIDATION_ERROR');
    }
    if (!['draft', 'pending', 'approved', 'rejected', 'suspended'].includes(nextVerStatus)) {
      throw new AppError('Invalid verification status.', 400, 'VALIDATION_ERROR');
    }

    const nextPhoto = verifiedNewPhotoUrl || existing.profile_photo_url;
    await conn.query(
      `UPDATE mechanics
       SET full_name = ?, headline = ?, bio = ?, experience_years = ?,
           phone = ?, city = ?, area = ?, is_available = ?,
           verification_status = ?, verification_notes = ?,
           verified_by = IF(? != ?, ?, verified_by),
           verified_at = IF(? = 'approved' AND verified_at IS NULL, NOW(), verified_at),
           supported_brands_json = ?, profile_photo_url = ?, updated_at = NOW()
       WHERE id = ?`,
      [
        nextFullName,
        nextHeadline,
        nextBio,
        nextExp,
        nextPhone,
        nextCity,
        nextArea,
        nextAvail,
        nextVerStatus,
        nextVerNotes,
        nextVerStatus,
        existing.verification_status,
        actorUserId,
        nextVerStatus,
        JSON.stringify(nextBrands),
        nextPhoto,
        mechanicId,
      ]
    );

    if (nextVerStatus !== existing.verification_status) {
      mechStatusChanged = nextVerStatus;
      if (nextVerStatus === 'approved') {
        await conn.query('UPDATE users SET is_verified = 1 WHERE id = ?', [existing.user_id]);
      } else if (nextVerStatus === 'suspended') {
        await conn.query('UPDATE users SET is_verified = 0 WHERE id = ?', [existing.user_id]);
      }
    }

    let nextGarageName = existing.associated_garage_name || null;
    const nextGarageId = body.associatedGarageId !== undefined ? (body.associatedGarageId || null) : existing.associated_garage_id;
    if (body.associatedGarageId !== undefined && nextGarageId !== existing.associated_garage_id) {
      await conn.query(
        "UPDATE garage_mechanic_memberships SET status = 'removed' WHERE mechanic_id = ? AND status = 'active'",
        [mechanicId]
      );
      if (nextGarageId) {
        const [[gar]] = await conn.query('SELECT id, name FROM garages WHERE id = ? LIMIT 1', [nextGarageId]);
        if (!gar) throw new AppError('Selected associated garage not found.', 400, 'GARAGE_NOT_FOUND');
        nextGarageName = gar.name;
        await conn.query(
          `INSERT INTO garage_mechanic_memberships (id, garage_id, mechanic_id, invited_by_user_id, role_title, status, invitation_note, responded_at)
           VALUES (?, ?, ?, ?, 'Garage Technician', 'active', 'Assigned via Super Admin Database Management', NOW())
           ON DUPLICATE KEY UPDATE status = 'active', responded_at = NOW()`,
          [`gmm-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`, nextGarageId, mechanicId, actorUserId]
        );
      } else {
        nextGarageName = null;
      }
    }

    let skillsUpdatedLabel = null;
    if (body.skillsText !== undefined) {
      const skillNames = parseJsonOrCsvList(body.skillsText);
      if (skillNames !== null) {
        await conn.query('DELETE FROM mechanic_skills WHERE mechanic_id = ?', [mechanicId]);
        for (const sName of skillNames) {
          await conn.query(
            `INSERT INTO mechanic_skills (id, mechanic_id, category_id, skill_name, proficiency_level, years_experience, pricing_type)
             VALUES (?, ?, 'svc-engine-diag', ?, 'senior', ?, 'quotation')`,
            [`ms-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`, mechanicId, sName.slice(0, 150), nextExp]
          );
        }
        skillsUpdatedLabel = skillNames.join(', ');
      }
    }

    const prevVals = {};
    const newVals = {};
    const track = (k, a, b) => {
      if (String(a ?? '') !== String(b ?? '')) {
        prevVals[k] = a ?? '';
        newVals[k] = b ?? '';
      }
    };
    track('fullName', existing.full_name, nextFullName);
    track('headline', existing.headline, nextHeadline);
    track('experienceYears', Number(existing.experience_years || 0), nextExp);
    track('city', existing.city, nextCity);
    track('area', existing.area, nextArea);
    track('isAvailable', Boolean(existing.is_available), Boolean(nextAvail));
    track('verificationStatus', existing.verification_status, nextVerStatus);
    track('associatedGarage', existing.associated_garage_name || 'Independent', nextGarageName || 'Independent');
    if (skillsUpdatedLabel !== null) newVals.skills = skillsUpdatedLabel;
    if (verifiedNewPhotoUrl) {
      prevVals.image = oldPhotoUrl || 'none';
      newVals.image = verifiedNewPhotoUrl;
    }

    const onlyImg = Boolean(verifiedNewPhotoUrl && Object.keys(newVals).length === 1 && newVals.image);
    const onlyVer = Boolean(!verifiedNewPhotoUrl && Object.keys(newVals).length === 1 && newVals.verificationStatus);
    const actionName = onlyImg ? 'IMAGE_UPDATE' : onlyVer ? 'STATUS_UPDATE' : 'UPDATE';

    await logAuditAction(
      {
        actorUserId,
        actorRole: 'super_admin',
        action: actionName,
        entityType: 'mechanic',
        entityId: mechanicId,
        ipAddress,
        details: {
          recordName: nextFullName,
          previousValues: prevVals,
          newValues: newVals,
          imageChanges: verifiedNewPhotoUrl ? { previousImage: oldPhotoUrl, newImage: verifiedNewPhotoUrl } : null,
          status: 'success',
        },
      },
      conn
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (verifiedNewPhotoUrl) {
      await safeDeleteLocalUpload(verifiedNewPhotoUrl, uploadPath);
    }
    await logFailedSuperAdminMutation({
      actorUserId,
      entityType: 'mechanic',
      entityId: mechanicId,
      ipAddress,
      reason: err.message,
      recordName: body?.fullName || null,
    });
    throw err;
  } finally {
    conn.release();
  }

  if (verifiedNewPhotoUrl && oldPhotoUrl && oldPhotoUrl !== verifiedNewPhotoUrl) {
    await safeDeleteLocalUpload(oldPhotoUrl, uploadPath);
  }

  const finalMechDetail = await getMechanicDetailSuperAdmin(mechanicId);
  if (mechStatusChanged && finalMechDetail?.mechanic) {
    await createNotification({
      userId: finalMechDetail.mechanic.userId,
      type: 'provider_verification',
      title: `Mechanic Verification: ${mechStatusChanged.toUpperCase()}`,
      message:
        mechStatusChanged === 'approved'
          ? `Your Mechanic profile (${finalMechDetail.mechanic.fullName}) is now approved and active on PartsBondhu.`
          : `Your Mechanic verification status is now ${mechStatusChanged}.${body.verificationNotes ? ` Note: ${body.verificationNotes}` : ''}`,
      linkUrl: '/mechanic-dashboard',
      referenceType: 'mechanic',
      referenceId: mechanicId,
    }).catch(() => {});
  }

  return finalMechDetail;
}

export async function listMerchantsSuperAdmin({ page = 1, limit = 20, search = '', approvalStatus = '', sortDir = 'desc' } = {}) {
  const where = ['1=1'];
  const params = [];
  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(m.id LIKE ? OR m.shop_name LIKE ? OR m.city LIKE ? OR m.phone LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like, like, like, like);
  }
  if (approvalStatus) {
    where.push('m.approval_status = ?');
    params.push(approvalStatus);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const orderDir = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(`SELECT COUNT(*) AS total FROM merchants m INNER JOIN users u ON u.id = m.user_id ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT m.*, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone,
            (SELECT COUNT(*) FROM products p WHERE p.merchant_id = m.id) AS product_count
     FROM merchants m
     INNER JOIN users u ON u.id = m.user_id
     ${whereSql}
     ORDER BY m.updated_at ${orderDir}
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((m) => ({
      id: m.id,
      userId: m.user_id,
      shopName: m.shop_name,
      specialty: m.specialty || '',
      city: m.city,
      address: m.address,
      locationLabel: m.location_label,
      phone: m.phone,
      imageUrl: m.image_url,
      ownerName: m.owner_name,
      ownerEmail: m.owner_email,
      approvalStatus: m.approval_status,
      verified: Boolean(m.verified),
      productCount: Number(m.product_count || 0),
      rating: Number(m.rating || 0),
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    })),
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function updateMerchantSuperAdmin(merchantId, body = {}, actorUserId, ipAddress = null) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[existing]] = await conn.query('SELECT * FROM merchants WHERE id = ? LIMIT 1 FOR UPDATE', [merchantId]);
    if (!existing) throw new AppError('Merchant not found.', 404, 'MERCHANT_NOT_FOUND');

    const nextShopName = body.shopName !== undefined ? String(body.shopName).trim() : existing.shop_name;
    const nextCity = body.city !== undefined ? String(body.city).trim() : existing.city;
    const nextSpecialty = body.specialty !== undefined ? String(body.specialty).trim() : existing.specialty;
    const nextApproval = body.approvalStatus !== undefined ? String(body.approvalStatus).trim().toLowerCase() : existing.approval_status;
    if (!['pending', 'approved', 'rejected'].includes(nextApproval)) {
      throw new AppError('Invalid merchant approval status.', 400, 'VALIDATION_ERROR');
    }

    await conn.query(
      `UPDATE merchants
       SET shop_name = ?, city = ?, specialty = ?, approval_status = ?, verified = IF(? = 'approved', 1, 0), updated_at = NOW()
       WHERE id = ?`,
      [nextShopName, nextCity, nextSpecialty, nextApproval, nextApproval, merchantId]
    );

    await logAuditAction(
      {
        actorUserId,
        actorRole: 'super_admin',
        action: nextApproval !== existing.approval_status ? 'STATUS_UPDATE' : 'UPDATE',
        entityType: 'merchant',
        entityId: merchantId,
        ipAddress,
        details: {
          recordName: nextShopName,
          previousValues: {
            shopName: existing.shop_name,
            city: existing.city,
            approvalStatus: existing.approval_status,
          },
          newValues: {
            shopName: nextShopName,
            city: nextCity,
            approvalStatus: nextApproval,
          },
          status: 'success',
        },
      },
      conn
    );
    await conn.commit();
    return { id: merchantId, shopName: nextShopName, approvalStatus: nextApproval };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
