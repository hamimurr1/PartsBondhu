import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function discoverShops({
  lat = null,
  lng = null,
  city = '',
  search = '',
  machineType = '',
  partSearch = '',
  sort = 'rating',
} = {}) {
  const where = ["m.approval_status = 'approved'"];
  const params = [];

  if (city && city !== 'All Bangladesh') {
    where.push('LOWER(m.city) = LOWER(?)');
    params.push(city.trim());
  }

  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(m.shop_name LIKE ? OR m.shop_name_bn LIKE ? OR m.specialty LIKE ? OR m.location_label LIKE ? OR m.city LIKE ?)');
    params.push(like, like, like, like, like);
  }

  if (machineType || partSearch) {
    const prodClauses = ["p2.merchant_id = m.id", "p2.status = 'active'", "p2.approval_status = 'approved'"];
    if (machineType) {
      prodClauses.push('p2.machine_category_id = ?');
      params.push(machineType);
    }
    if (partSearch) {
      const pLike = `%${partSearch.trim()}%`;
      prodClauses.push('(p2.name LIKE ? OR p2.part_number LIKE ? OR p2.primary_model LIKE ?)');
      params.push(pLike, pLike, pLike);
    }
    where.push(`EXISTS (SELECT 1 FROM products p2 WHERE ${prodClauses.join(' AND ')})`);
  }

  // Note: Only select public shop profile columns — never expose customer or private owner emails/coordinates
  const [rows] = await pool.query(
    `SELECT m.id, m.shop_name, m.shop_name_bn, m.specialty, m.city, m.address, m.location_label,
            m.latitude, m.longitude, m.phone, m.image_url, m.cover_image_url,
            m.rating, m.reviews_count, m.verified, m.badge, m.trade_license,
            m.established_year, m.opening_hours,
            COUNT(p.id) AS live_products_count
     FROM merchants m
     LEFT JOIN products p ON p.merchant_id = m.id AND p.status = 'active' AND p.approval_status = 'approved'
     WHERE ${where.join(' AND ')}
     GROUP BY m.id`,
    params
  );

  const hasGeo = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && lat !== '' && lng !== '';
  const userLat = hasGeo ? Number(lat) : null;
  const userLng = hasGeo ? Number(lng) : null;

  const mapped = rows.map((r) => {
    let distanceKm = null;
    if (hasGeo && r.latitude !== null && r.longitude !== null) {
      distanceKm = haversineKm(userLat, userLng, Number(r.latitude), Number(r.longitude));
    }
    return {
      id: r.id,
      name: r.shop_name,
      nameBn: r.shop_name_bn,
      specialty: r.specialty,
      city: r.city,
      address: r.address,
      location: r.location_label,
      latitude: r.latitude !== null ? Number(r.latitude) : null,
      longitude: r.longitude !== null ? Number(r.longitude) : null,
      distanceKm,
      distance: distanceKm !== null ? `${distanceKm} km away` : `${r.city} Hub`,
      phone: r.phone,
      image: r.image_url,
      coverImage: r.cover_image_url,
      rating: Number(r.rating),
      reviewsCount: Number(r.reviews_count),
      verified: Boolean(r.verified),
      badge: r.badge,
      tradeLicense: r.trade_license,
      establishedYear: r.established_year,
      openingHours: r.opening_hours,
      productsCount: Number(r.live_products_count || 0),
    };
  });

  if (sort === 'distance' && hasGeo) {
    mapped.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  } else if (sort === 'products') {
    mapped.sort((a, b) => b.productsCount - a.productsCount);
  } else {
    mapped.sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
  }

  return mapped;
}

export async function getShopProfileAndInventory(shopId, { search = '', condition = '' } = {}) {
  const [[shop]] = await pool.query(
    `SELECT id, shop_name, shop_name_bn, specialty, city, address, location_label,
            latitude, longitude, phone, image_url, cover_image_url,
            rating, reviews_count, verified, badge, trade_license, established_year, opening_hours
     FROM merchants WHERE id = ? AND approval_status = 'approved' LIMIT 1`,
    [shopId]
  );
  if (!shop) {
    throw new AppError('Merchant shop not found.', 404, 'SHOP_NOT_FOUND');
  }

  const pWhere = ["p.merchant_id = ?", "p.status = 'active'", "p.approval_status = 'approved'"];
  const pParams = [shopId];
  if (search) {
    const like = `%${search.trim()}%`;
    pWhere.push('(p.name LIKE ? OR p.part_number LIKE ? OR p.primary_model LIKE ?)');
    pParams.push(like, like, like);
  }
  if (condition === 'new' || condition === 'used') {
    pWhere.push('p.condition_type = ?');
    pParams.push(condition);
  }

  const [prodRows] = await pool.query(
    `SELECT p.*, mb.slug AS brand_slug, mb.name AS brand_name,
            inv.stock_quantity, inv.in_stock, inv.warehouse_location,
            (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1) AS primary_image
     FROM products p
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE ${pWhere.join(' AND ')}
     ORDER BY p.is_popular DESC, p.created_at DESC`,
    pParams
  );

  return {
    shop: {
      id: shop.id,
      name: shop.shop_name,
      nameBn: shop.shop_name_bn,
      specialty: shop.specialty,
      city: shop.city,
      address: shop.address,
      location: shop.location_label,
      latitude: shop.latitude !== null ? Number(shop.latitude) : null,
      longitude: shop.longitude !== null ? Number(shop.longitude) : null,
      phone: shop.phone,
      image: shop.image_url,
      coverImage: shop.cover_image_url,
      rating: Number(shop.rating),
      reviewsCount: Number(shop.reviews_count),
      verified: Boolean(shop.verified),
      badge: shop.badge,
      tradeLicense: shop.trade_license,
      establishedYear: shop.established_year,
      openingHours: shop.opening_hours,
      productsCount: prodRows.length,
    },
    products: prodRows.map((r) => ({
      id: r.id,
      name: r.name,
      nameBn: r.name_bn,
      machineType: r.machine_category_id,
      brand: r.brand_slug || r.brand_name?.toLowerCase(),
      model: r.primary_model,
      subsystem: r.product_category_id,
      condition: r.condition_type,
      partNumber: r.part_number,
      price: Number(r.price),
      originalPrice: r.original_price ? Number(r.original_price) : null,
      inStock: Boolean(r.in_stock ?? 1),
      stockCount: Number(r.stock_quantity ?? 0),
      rating: Number(r.rating),
      reviewsCount: Number(r.reviews_count),
      images: [r.primary_image || 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80'],
      seller: {
        id: shop.id,
        name: shop.shop_name,
        location: r.warehouse_location || shop.location_label,
        verified: Boolean(shop.verified),
      },
    })),
  };
}
