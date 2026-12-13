import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { findProductById } from '../models/product.model.js';
import { adjustStockTx } from './inventory.service.js';
import { logAuditAction } from './audit.service.js';
import { validateProductListingPayload } from '../validators/phase2.validator.js';

async function resolveMachineCategory(conn, machineType) {
  const aliases = {
    motorcycle: 'motorcycles',
    bike: 'motorcycles',
    car: 'cars',
    tractor: 'tractors',
    truck: 'trucks',
  };
  const candidate = aliases[String(machineType || '').toLowerCase()] || machineType;
  const [[mc]] = await conn.query('SELECT id FROM machine_categories WHERE id = ? LIMIT 1', [candidate]);
  if (mc) return mc.id;
  const [[firstMc]] = await conn.query('SELECT id FROM machine_categories LIMIT 1');
  return firstMc?.id || 'motorcycles';
}

async function resolveBrandRowId(conn, safeMachineType, brandSlugOrName) {
  const slug = String(brandSlugOrName || 'generic').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const [existing] = await conn.query(
    'SELECT id FROM machine_brands WHERE machine_category_id = ? AND (slug = ? OR LOWER(name) = LOWER(?)) LIMIT 1',
    [safeMachineType, slug, brandSlugOrName]
  );
  if (existing[0]) return existing[0].id;

  const brandRowId = `${safeMachineType}_${slug}`;
  const displayName = String(brandSlugOrName || 'Generic').charAt(0).toUpperCase() + String(brandSlugOrName || 'Generic').slice(1);
  await conn.query(
    `INSERT IGNORE INTO machine_brands (id, machine_category_id, name, slug, origin_country)
     VALUES (?, ?, ?, ?, 'OEM / Aftermarket')`,
    [brandRowId, safeMachineType, displayName, slug]
  );
  return brandRowId;
}

export async function getMerchantProfileForUser(userId) {
  const [rows] = await pool.query(
    `SELECT m.*, u.name AS owner_name, u.email AS owner_email
     FROM merchants m
     INNER JOIN users u ON u.id = m.user_id
     WHERE m.user_id = ?
     ORDER BY m.created_at ASC`,
    [userId]
  );
  if (!rows[0]) {
    throw new AppError('Merchant shop profile not found for this account.', 404, 'MERCHANT_NOT_FOUND');
  }
  return {
    primaryShop: {
      id: rows[0].id,
      userId: rows[0].user_id,
      shopName: rows[0].shop_name,
      shopNameBn: rows[0].shop_name_bn,
      specialty: rows[0].specialty,
      city: rows[0].city,
      address: rows[0].address,
      locationLabel: rows[0].location_label,
      phone: rows[0].phone,
      imageUrl: rows[0].image_url,
      coverImageUrl: rows[0].cover_image_url,
      rating: Number(rows[0].rating),
      reviewsCount: Number(rows[0].reviews_count),
      verified: Boolean(rows[0].verified),
      approvalStatus: rows[0].approval_status,
      badge: rows[0].badge,
      openingHours: rows[0].opening_hours,
      latitude: rows[0].latitude !== null ? Number(rows[0].latitude) : null,
      longitude: rows[0].longitude !== null ? Number(rows[0].longitude) : null,
      tradeLicense: rows[0].trade_license,
      ownerName: rows[0].owner_name,
      ownerEmail: rows[0].owner_email,
    },
    shops: rows.map((r) => ({
      id: r.id,
      shopName: r.shop_name,
      city: r.city,
      locationLabel: r.location_label,
      approvalStatus: r.approval_status,
      verified: Boolean(r.verified),
    })),
  };
}

export async function updateMerchantProfileForUser(userId, payload = {}) {
  const [rows] = await pool.query(
    'SELECT * FROM merchants WHERE user_id = ? ORDER BY created_at ASC LIMIT 1',
    [userId]
  );
  if (!rows[0]) {
    throw new AppError('Merchant shop profile not found.', 404, 'MERCHANT_NOT_FOUND');
  }
  const m = rows[0];
  await pool.query(
    `UPDATE merchants
     SET shop_name = ?, shop_name_bn = ?, specialty = ?, city = ?, address = ?, location_label = ?,
         latitude = ?, longitude = ?, phone = ?, opening_hours = ?
     WHERE id = ?`,
    [
      payload.shopName ?? m.shop_name,
      payload.shopNameBn ?? m.shop_name_bn,
      payload.specialty ?? m.specialty,
      payload.city ?? m.city,
      payload.address ?? m.address,
      payload.locationLabel ?? m.location_label,
      payload.latitude !== undefined ? (payload.latitude === null || payload.latitude === '' ? null : Number(payload.latitude)) : m.latitude,
      payload.longitude !== undefined ? (payload.longitude === null || payload.longitude === '' ? null : Number(payload.longitude)) : m.longitude,
      payload.phone ?? m.phone,
      payload.openingHours ?? m.opening_hours,
      m.id,
    ]
  );
  return getMerchantProfileForUser(userId);
}

export async function listMerchantProducts(userId, role) {
  let rows;
  if (role === 'admin') {
    [rows] = await pool.query(
      `SELECT p.*, mb.slug AS brand_slug, mb.name AS brand_name, pc.name AS category_name,
              inv.stock_quantity, inv.low_stock_threshold, inv.in_stock, inv.warehouse_location,
              m.shop_name AS merchant_name, m.location_label AS merchant_location, m.verified AS merchant_verified,
              (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1) AS primary_image
       FROM products p
       LEFT JOIN machine_brands mb ON mb.id = p.brand_id
       LEFT JOIN product_categories pc ON pc.id = p.product_category_id
       LEFT JOIN merchants m ON m.id = p.merchant_id
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE p.status != 'archived'
       ORDER BY p.created_at DESC`
    );
  } else {
    [rows] = await pool.query(
      `SELECT p.*, mb.slug AS brand_slug, mb.name AS brand_name, pc.name AS category_name,
              inv.stock_quantity, inv.low_stock_threshold, inv.in_stock, inv.warehouse_location,
              m.shop_name AS merchant_name, m.location_label AS merchant_location, m.verified AS merchant_verified,
              (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1) AS primary_image
       FROM products p
       LEFT JOIN machine_brands mb ON mb.id = p.brand_id
       LEFT JOIN product_categories pc ON pc.id = p.product_category_id
       LEFT JOIN merchants m ON m.id = p.merchant_id
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE p.status != 'archived' AND (p.seller_user_id = ? OR m.user_id = ?)
       ORDER BY p.created_at DESC`,
      [userId, userId]
    );
  }

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    nameBn: r.name_bn,
    partNumber: r.part_number,
    machineType: r.machine_category_id,
    brand: r.brand_slug || r.brand_name?.toLowerCase(),
    model: r.primary_model,
    subsystem: r.product_category_id,
    condition: r.condition_type,
    conditionDescription: r.condition_description,
    price: Number(r.price),
    originalPrice: r.original_price ? Number(r.original_price) : null,
    stockCount: Number(r.stock_quantity ?? 0),
    lowStockThreshold: Number(r.low_stock_threshold ?? 5),
    isLowStock: Number(r.stock_quantity ?? 0) <= Number(r.low_stock_threshold ?? 5),
    inStock: Boolean(r.in_stock),
    status: r.status,
    approvalStatus: r.approval_status,
    listingType: r.listing_type,
    sellerLocation: r.seller_location || r.merchant_location || r.warehouse_location || 'Dhaka',
    sellerContact: r.seller_contact,
    images: [r.primary_image || 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80'],
    seller: {
      id: r.merchant_id || r.seller_user_id,
      name: r.merchant_name || 'Merchant Shop',
      location: r.warehouse_location || r.merchant_location || 'Dhaka',
      verified: Boolean(r.merchant_verified ?? 1),
    },
    createdAt: r.created_at,
  }));
}

export async function createSellerProduct(userId, role, payload = {}, { listingType = 'merchant', reqContext = {} } = {}) {
  const clean = validateProductListingPayload(payload, { isPatch: false });
  const conn = await pool.getConnection();
  let productId;

  try {
    await conn.beginTransaction();

    let merchantId = null;
    let approvalStatus = 'approved';
    let defaultLocation = clean.location || 'Dhaka';
    let defaultContact = clean.sellerContact || null;

    if (listingType === 'merchant' && role !== 'admin') {
      const [mRows] = await conn.query(
        'SELECT * FROM merchants WHERE user_id = ? ORDER BY created_at ASC',
        [userId]
      );
      if (!mRows[0]) {
        throw new AppError('Merchant shop profile is required before listing products.', 403, 'MERCHANT_REQUIRED');
      }
      const chosenShop = payload.shopId ? mRows.find((s) => s.id === payload.shopId) : mRows[0];
      const targetShop = chosenShop || mRows[0];
      if (targetShop.approval_status !== 'approved') {
        throw new AppError(
          `Merchant account is currently "${targetShop.approval_status}". Only approved merchants can publish parts.`,
          403,
          'MERCHANT_NOT_APPROVED'
        );
      }
      merchantId = targetShop.id;
      defaultLocation = clean.location || targetShop.location_label || targetShop.city;
      defaultContact = clean.sellerContact || targetShop.phone;
    } else if (listingType === 'individual' && role !== 'admin') {
      const [[ind]] = await conn.query('SELECT * FROM individual_sellers WHERE user_id = ? LIMIT 1', [userId]);
      if (!ind) {
        throw new AppError('Individual seller profile required.', 403, 'SELLER_PROFILE_REQUIRED');
      }
      approvalStatus = ind.approval_status === 'approved' ? 'approved' : 'pending';
      defaultLocation = clean.location || `${ind.area}, ${ind.city}`;
      defaultContact = clean.sellerContact || ind.phone;
    }

    const [[subCat]] = await conn.query('SELECT id FROM product_categories WHERE id = ? LIMIT 1', [clean.subsystem]);
    const safeSubsystem = subCat ? clean.subsystem : 'engine';
    const safeMachineType = await resolveMachineCategory(conn, clean.machineType);
    const brandRowId = await resolveBrandRowId(conn, safeMachineType, clean.brand);

    productId = `pb-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

    await conn.query(
      `INSERT INTO products
        (id, seller_user_id, merchant_id, machine_category_id, brand_id, product_category_id, primary_model,
         name, name_bn, part_number, condition_type, condition_description, price, original_price, description,
         specifications_json, rating, reviews_count, status, approval_status, listing_type, seller_contact, seller_location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.8, 0, 'active', ?, ?, ?, ?)`,
      [
        productId,
        userId,
        merchantId,
        safeMachineType,
        brandRowId,
        safeSubsystem,
        clean.model,
        clean.name,
        clean.nameBn || null,
        clean.partNumber,
        clean.condition,
        clean.conditionDescription || null,
        clean.price,
        clean.originalPrice || null,
        clean.description || '',
        JSON.stringify(clean.specifications || { Condition: clean.condition === 'used' ? 'Used OEM' : 'Brand New' }),
        approvalStatus,
        listingType,
        defaultContact,
        defaultLocation,
      ]
    );

    const images =
      clean.images && clean.images.length > 0
        ? clean.images
        : ['https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80'];
    for (let i = 0; i < images.length; i++) {
      await conn.query(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)',
        [productId, images[i], i === 0 ? 1 : 0, i]
      );
    }

    await conn.query(
      `INSERT INTO product_compatibility (product_id, brand_name, model_name, year_from, year_to, fitment_notes, is_verified)
       VALUES (?, ?, ?, 2012, 2026, ?, ?)`,
      [productId, clean.brand.toUpperCase(), clean.model, `Direct fitment for ${clean.model}`, listingType === 'merchant' ? 1 : 0]
    );

    const initialStock = Number(clean.stockCount ?? 1);
    await conn.query(
      `INSERT INTO inventory (product_id, sku, stock_quantity, low_stock_threshold, in_stock, warehouse_location)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        productId,
        `SKU-${productId.toUpperCase()}`,
        initialStock,
        clean.lowStockThreshold || 5,
        initialStock > 0 ? 1 : 0,
        defaultLocation,
      ]
    );

    await conn.query(
      `INSERT INTO inventory_movements
        (product_id, actor_user_id, movement_type, quantity_change, previous_quantity, new_quantity, reference_type, reference_id, note)
       VALUES (?, ?, 'restock', ?, 0, ?, 'listing', ?, ?)`,
      [productId, userId, initialStock, initialStock, productId, 'Initial stock set on product creation']
    );

    if (listingType === 'individual') {
      await conn.query(
        'UPDATE individual_sellers SET active_listings = active_listings + 1 WHERE user_id = ?',
        [userId]
      );
    }

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: role,
        action: 'PRODUCT_CREATED',
        entityType: 'product',
        entityId: productId,
        ipAddress: reqContext.ipAddress,
        details: { listingType, approvalStatus, price: clean.price, stockCount: initialStock },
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

  return findProductById(productId);
}

async function assertProductOwnership(conn, productId, userId, role) {
  const [[product]] = await conn.query(
    `SELECT p.*, m.user_id AS merchant_owner_id
     FROM products p
     LEFT JOIN merchants m ON m.id = p.merchant_id
     WHERE p.id = ?
     LIMIT 1`,
    [productId]
  );
  if (!product) {
    throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  const isOwner = product.seller_user_id === userId || product.merchant_owner_id === userId;
  if (role !== 'admin' && !isOwner) {
    throw new AppError('You do not have permission to modify another seller\'s product.', 403, 'FORBIDDEN');
  }
  return product;
}

export async function updateSellerProduct(userId, role, productId, payload = {}, reqContext = {}) {
  const clean = validateProductListingPayload(payload, { isPatch: true });
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();
    const existing = await assertProductOwnership(conn, productId, userId, role);

    const fields = [];
    const vals = [];

    if (clean.name !== undefined) {
      fields.push('name = ?');
      vals.push(clean.name);
    }
    if (clean.nameBn !== undefined) {
      fields.push('name_bn = ?');
      vals.push(clean.nameBn);
    }
    if (clean.partNumber !== undefined) {
      fields.push('part_number = ?');
      vals.push(clean.partNumber);
    }
    if (clean.model !== undefined) {
      fields.push('primary_model = ?');
      vals.push(clean.model);
    }
    if (clean.condition !== undefined) {
      fields.push('condition_type = ?');
      vals.push(clean.condition);
    }
    if (clean.conditionDescription !== undefined) {
      fields.push('condition_description = ?');
      vals.push(clean.conditionDescription);
    }
    if (clean.price !== undefined) {
      fields.push('price = ?');
      vals.push(clean.price);
    }
    if (clean.description !== undefined) {
      fields.push('description = ?');
      vals.push(clean.description);
    }
    if (clean.location !== undefined) {
      fields.push('seller_location = ?');
      vals.push(clean.location);
    }
    if (clean.sellerContact !== undefined) {
      fields.push('seller_contact = ?');
      vals.push(clean.sellerContact);
    }
    if (payload.status && ['active', 'inactive'].includes(payload.status)) {
      fields.push('status = ?');
      vals.push(payload.status);
    }

    if (fields.length > 0) {
      vals.push(productId);
      await conn.query(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`, vals);
    }

    if (clean.images && clean.images.length > 0) {
      await conn.query('DELETE FROM product_images WHERE product_id = ?', [productId]);
      for (let i = 0; i < clean.images.length; i++) {
        await conn.query(
          'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)',
          [productId, clean.images[i], i === 0 ? 1 : 0, i]
        );
      }
    }

    if (clean.stockCount !== undefined) {
      const [[inv]] = await conn.query('SELECT stock_quantity FROM inventory WHERE product_id = ? FOR UPDATE', [
        productId,
      ]);
      const currentQty = Number(inv?.stock_quantity ?? 0);
      const delta = clean.stockCount - currentQty;
      if (delta !== 0) {
        await adjustStockTx(conn, {
          productId,
          actorUserId: userId,
          movementType: delta > 0 ? 'restock' : 'manual_adjustment',
          quantityDelta: delta,
          referenceType: 'merchant_edit',
          referenceId: productId,
          note: payload.stockNote || `Stock adjusted from ${currentQty} to ${clean.stockCount}`,
        });
      }
    }

    if (clean.lowStockThreshold !== undefined) {
      await conn.query('UPDATE inventory SET low_stock_threshold = ? WHERE product_id = ?', [
        clean.lowStockThreshold,
        productId,
      ]);
    }

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: role,
        action: 'PRODUCT_UPDATED',
        entityType: 'product',
        entityId: productId,
        ipAddress: reqContext.ipAddress,
        details: { updatedFields: Object.keys(clean), previousPrice: Number(existing.price) },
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

  return findProductById(productId);
}

export async function deleteSellerProduct(userId, role, productId, reqContext = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await assertProductOwnership(conn, productId, userId, role);

    await conn.query("UPDATE products SET status = 'archived' WHERE id = ?", [productId]);
    await conn.query('UPDATE inventory SET in_stock = 0 WHERE product_id = ?', [productId]);

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: role,
        action: 'PRODUCT_ARCHIVED',
        entityType: 'product',
        entityId: productId,
        ipAddress: reqContext.ipAddress,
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

  return { deletedId: productId };
}

export async function getMerchantAnalyticsAndInventory(userId, role) {
  const ownershipFilter =
    role === 'admin' ? '1=1' : '(p.seller_user_id = ? OR m.user_id = ?)';
  const params = role === 'admin' ? [] : [userId, userId];

  const [[listingStats]] = await pool.query(
    `SELECT COUNT(*) AS totalListings,
            SUM(CASE WHEN inv.stock_quantity > 0 AND inv.stock_quantity <= inv.low_stock_threshold THEN 1 ELSE 0 END) AS lowStockCount,
            SUM(CASE WHEN inv.stock_quantity = 0 THEN 1 ELSE 0 END) AS outOfStockCount
     FROM products p
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.status = 'active' AND ${ownershipFilter}`,
    params
  );

  const [orderAggRows] = await pool.query(
    `SELECT o.status,
            COUNT(DISTINCT o.id) AS orderCount,
            COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS revenue
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     LEFT JOIN merchants m ON m.id = oi.merchant_id
     WHERE ${role === 'admin' ? '1=1' : '(oi.seller_user_id = ? OR m.user_id = ?)'}
     GROUP BY o.status`,
    params
  );

  let totalOrders = 0;
  let pendingOrders = 0;
  let totalRevenue = 0;
  for (const row of orderAggRows) {
    const cnt = Number(row.orderCount);
    totalOrders += cnt;
    if (['pending', 'confirmed', 'processing'].includes(row.status)) {
      pendingOrders += cnt;
    }
    if (row.status !== 'cancelled') {
      totalRevenue += Number(row.revenue);
    }
  }

  const [monthlyRows] = await pool.query(
    `SELECT DATE_FORMAT(o.created_at, '%b %Y') AS monthLabel,
            DATE_FORMAT(o.created_at, '%Y-%m') AS sortKey,
            COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS revenue,
            COUNT(DISTINCT o.id) AS orders
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     LEFT JOIN merchants m ON m.id = oi.merchant_id
     WHERE o.status != 'cancelled' AND ${role === 'admin' ? '1=1' : '(oi.seller_user_id = ? OR m.user_id = ?)'}
     GROUP BY sortKey, monthLabel
     ORDER BY sortKey ASC
     LIMIT 6`,
    params
  );

  const [lowStockItems] = await pool.query(
    `SELECT p.id, p.name, p.part_number, inv.stock_quantity, inv.low_stock_threshold
     FROM products p
     LEFT JOIN merchants m ON m.id = p.merchant_id
     INNER JOIN inventory inv ON inv.product_id = p.id
     WHERE p.status = 'active' AND inv.stock_quantity <= inv.low_stock_threshold AND ${ownershipFilter}
     ORDER BY inv.stock_quantity ASC
     LIMIT 12`,
    params
  );

  const [movements] = await pool.query(
    `SELECT im.*, p.name AS product_name, p.part_number
     FROM inventory_movements im
     INNER JOIN products p ON p.id = im.product_id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     WHERE ${ownershipFilter}
     ORDER BY im.created_at DESC, im.id DESC
     LIMIT 20`,
    params
  );

  const [topProducts] = await pool.query(
    `SELECT p.id, p.name, p.part_number, p.price, COALESCE(inv.stock_quantity, 0) AS stock_quantity,
            COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.quantity ELSE 0 END), 0) AS units_sold,
            COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.unit_price * oi.quantity ELSE 0 END), 0) AS revenue
     FROM products p
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN order_items oi ON oi.product_id = p.id
     LEFT JOIN orders o ON o.id = oi.order_id
     WHERE p.status = 'active' AND ${ownershipFilter}
     GROUP BY p.id, p.name, p.part_number, p.price, inv.stock_quantity
     ORDER BY units_sold DESC, revenue DESC
     LIMIT 6`,
    params
  );

  return {
    metrics: {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalOrders,
      pendingOrders,
      activeListings: Number(listingStats?.totalListings || 0),
      lowStockCount: Number(listingStats?.lowStockCount || 0),
      outOfStockCount: Number(listingStats?.outOfStockCount || 0),
    },
    monthlyRevenue: monthlyRows.map((m) => ({
      month: m.monthLabel,
      revenue: Number(m.revenue),
      orders: Number(m.orders),
    })),
    topProducts: topProducts.map((tp) => ({
      id: tp.id,
      name: tp.name,
      partNumber: tp.part_number,
      price: Number(tp.price),
      stockCount: Number(tp.stock_quantity),
      unitsSold: Number(tp.units_sold),
      revenue: Number(tp.revenue),
    })),
    lowStockItems: lowStockItems.map((item) => ({
      id: item.id,
      name: item.name,
      partNumber: item.part_number,
      stockCount: Number(item.stock_quantity),
      lowStockThreshold: Number(item.low_stock_threshold),
    })),
    inventoryMovements: movements.map((mv) => ({
      id: mv.id,
      productId: mv.product_id,
      productName: mv.product_name,
      partNumber: mv.part_number,
      movementType: mv.movement_type,
      quantityChange: Number(mv.quantity_change),
      previousQuantity: Number(mv.previous_quantity),
      newQuantity: Number(mv.new_quantity),
      referenceType: mv.reference_type,
      referenceId: mv.reference_id,
      note: mv.note,
      createdAt: mv.created_at,
    })),
  };
}
