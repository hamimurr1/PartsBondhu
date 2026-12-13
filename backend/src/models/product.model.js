import { pool } from '../config/db.js';

function mapProductRow(row, images = [], compatibility = []) {
  let specs = {};
  if (row.specifications_json) {
    specs =
      typeof row.specifications_json === 'string'
        ? JSON.parse(row.specifications_json)
        : row.specifications_json;
  }

  return {
    id: row.id,
    name: row.name,
    nameBn: row.name_bn,
    machineType: row.machine_category_id,
    brand: row.brand_slug || row.brand_name?.toLowerCase(),
    brandName: row.brand_name,
    model: row.primary_model,
    subsystem: row.product_category_id,
    categoryName: row.category_name,
    condition: row.condition_type,
    conditionDescription: row.condition_description || null,
    partNumber: row.part_number,
    price: Number(row.price),
    originalPrice: row.original_price ? Number(row.original_price) : null,
    inStock: Boolean(row.in_stock ?? 1),
    stockCount: Number(row.stock_quantity ?? 0),
    lowStockThreshold: Number(row.low_stock_threshold ?? 5),
    isLowStock: Number(row.stock_quantity ?? 0) > 0 && Number(row.stock_quantity ?? 0) <= Number(row.low_stock_threshold ?? 5),
    approvalStatus: row.approval_status || 'approved',
    listingType: row.listing_type || (row.merchant_id ? 'merchant' : 'individual'),
    rating: Number(row.rating),
    reviewsCount: Number(row.reviews_count),
    seller: {
      id: row.merchant_id || row.seller_user_id,
      userId: row.seller_user_id,
      name: row.merchant_name || row.seller_user_name || 'Verified Seller',
      location: row.warehouse_location || row.merchant_location || row.seller_location || 'Dhaka',
      contact: row.seller_contact || null,
      verified: Boolean(row.merchant_verified ?? (row.listing_type === 'individual' ? 0 : 1)),
    },
    images: images.length > 0 ? images : ['https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80'],
    description: row.description,
    specifications: specs,
    compatibility,
    isFeatured: Boolean(row.is_featured),
    isPopular: Boolean(row.is_popular),
    createdAt: row.created_at,
  };
}

export async function queryProducts({
  search = '',
  partNumber = '',
  machineType = '',
  brand = '',
  model = '',
  category = '',
  condition = '',
  minPrice = null,
  maxPrice = null,
  location = '',
  verifiedOnly = false,
  sort = 'popular',
  page = 1,
  limit = 24,
} = {}) {
  const where = ["p.status = 'active'", "p.approval_status = 'approved'"];
  const params = [];

  if (search) {
    const like = `%${search.trim()}%`;
    where.push(
      '(p.name LIKE ? OR p.name_bn LIKE ? OR p.part_number LIKE ? OR p.primary_model LIKE ? OR mb.name LIKE ? OR p.description LIKE ?)'
    );
    params.push(like, like, like, like, like, like);
  }
  if (partNumber) {
    where.push('p.part_number LIKE ?');
    params.push(`%${partNumber.trim()}%`);
  }
  if (machineType) {
    where.push('p.machine_category_id = ?');
    params.push(machineType);
  }
  if (brand) {
    where.push('(mb.slug = ? OR LOWER(mb.name) = LOWER(?))');
    params.push(brand.toLowerCase(), brand);
  }
  if (model) {
    where.push('(p.primary_model LIKE ? OR EXISTS (SELECT 1 FROM product_compatibility pc2 WHERE pc2.product_id = p.id AND pc2.model_name LIKE ?))');
    params.push(`%${model}%`, `%${model}%`);
  }
  if (category) {
    where.push('p.product_category_id = ?');
    params.push(category);
  }
  if (condition === 'new' || condition === 'used') {
    where.push('p.condition_type = ?');
    params.push(condition);
  }
  if (minPrice !== null && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    where.push('p.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== null && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    where.push('p.price <= ?');
    params.push(Number(maxPrice));
  }
  if (location) {
    where.push('(m.location_label LIKE ? OR m.city LIKE ? OR inv.warehouse_location LIKE ?)');
    const locLike = `%${location.trim()}%`;
    params.push(locLike, locLike, locLike);
  }
  if (verifiedOnly) {
    where.push('m.verified = 1');
  }

  let orderBy = 'p.is_popular DESC, p.rating DESC, p.created_at DESC';
  if (sort === 'price-asc') orderBy = 'p.price ASC';
  else if (sort === 'price-desc') orderBy = 'p.price DESC';
  else if (sort === 'rating') orderBy = 'p.rating DESC, p.reviews_count DESC';
  else if (sort === 'newest') orderBy = 'p.created_at DESC';

  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 24));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const whereSql = where.join(' AND ');

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM products p
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT p.*, mb.slug AS brand_slug, mb.name AS brand_name, pc.name AS category_name,
            inv.stock_quantity, inv.low_stock_threshold, inv.in_stock, inv.warehouse_location,
            m.shop_name AS merchant_name, m.location_label AS merchant_location, m.verified AS merchant_verified,
            u.name AS seller_user_name, COALESCE(p.seller_location, u.location) AS seller_location
     FROM products p
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN product_categories pc ON pc.id = p.product_category_id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN users u ON u.id = p.seller_user_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE ${whereSql}
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  if (rows.length === 0) {
    return {
      items: [],
      pagination: { page: safePage, limit: safeLimit, total: 0, totalPages: 0 },
    };
  }

  const productIds = rows.map((r) => r.id);
  const [imgRows] = await pool.query(
    `SELECT product_id, image_url FROM product_images WHERE product_id IN (?) ORDER BY is_primary DESC, sort_order ASC`,
    [productIds]
  );
  const [compatRows] = await pool.query(
    `SELECT product_id, brand_name, model_name, year_from, year_to, fitment_notes, is_verified FROM product_compatibility WHERE product_id IN (?)`,
    [productIds]
  );

  const imagesByProduct = {};
  for (const img of imgRows) {
    imagesByProduct[img.product_id] = imagesByProduct[img.product_id] || [];
    imagesByProduct[img.product_id].push(img.image_url);
  }

  const compatByProduct = {};
  for (const c of compatRows) {
    compatByProduct[c.product_id] = compatByProduct[c.product_id] || [];
    compatByProduct[c.product_id].push({
      brand: c.brand_name,
      model: c.model_name,
      yearFrom: c.year_from,
      yearTo: c.year_to,
      fitmentNotes: c.fitment_notes,
      verified: Boolean(c.is_verified),
    });
  }

  const total = Number(countRow?.total || 0);
  return {
    items: rows.map((r) => mapProductRow(r, imagesByProduct[r.id] || [], compatByProduct[r.id] || [])),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

export async function findProductById(id) {
  const [rows] = await pool.query(
    `SELECT p.*, mb.slug AS brand_slug, mb.name AS brand_name, pc.name AS category_name,
            inv.stock_quantity, inv.low_stock_threshold, inv.in_stock, inv.warehouse_location,
            m.shop_name AS merchant_name, m.location_label AS merchant_location, m.verified AS merchant_verified,
            u.name AS seller_user_name, COALESCE(p.seller_location, u.location) AS seller_location
     FROM products p
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN product_categories pc ON pc.id = p.product_category_id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN users u ON u.id = p.seller_user_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.id = ?
     LIMIT 1`,
    [id]
  );

  if (!rows[0]) return null;

  const [imgRows] = await pool.query(
    'SELECT image_url FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC',
    [id]
  );
  const [compatRows] = await pool.query(
    'SELECT brand_name AS brand, model_name AS model, year_from AS yearFrom, year_to AS yearTo, fitment_notes AS fitmentNotes, is_verified AS verified FROM product_compatibility WHERE product_id = ?',
    [id]
  );

  return mapProductRow(
    rows[0],
    imgRows.map((x) => x.image_url),
    compatRows.map((c) => ({ ...c, verified: Boolean(c.verified) }))
  );
}
