import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';

async function ensureWishlistId(userId) {
  await pool.query('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', [userId]);
  const [[row]] = await pool.query('SELECT id FROM wishlists WHERE user_id = ? LIMIT 1', [userId]);
  return row.id;
}

export async function getWishlistForUser(userId) {
  const wishlistId = await ensureWishlistId(userId);
  const [rows] = await pool.query(
    `SELECT wi.product_id, wi.created_at,
            p.name, p.name_bn, p.part_number, p.price, p.original_price, p.condition_type,
            p.primary_model, mb.slug AS brand_slug, mb.name AS brand_name,
            inv.stock_quantity, inv.in_stock,
            m.id AS merchant_id, m.shop_name AS merchant_name,
            (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
     FROM wishlist_items wi
     INNER JOIN products p ON p.id = wi.product_id
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     WHERE wi.wishlist_id = ?
     ORDER BY wi.created_at DESC`,
    [wishlistId]
  );

  return {
    productIds: rows.map((r) => r.product_id),
    items: rows.map((r) => ({
      productId: r.product_id,
      addedAt: r.created_at,
      name: r.name,
      nameBn: r.name_bn,
      partNumber: r.part_number,
      price: Number(r.price),
      originalPrice: r.original_price ? Number(r.original_price) : null,
      condition: r.condition_type,
      brand: r.brand_slug || r.brand_name?.toLowerCase(),
      model: r.primary_model,
      inStock: Boolean(r.in_stock),
      stockCount: Number(r.stock_quantity ?? 0),
      image: r.primary_image || 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80',
      sellerName: r.merchant_name || 'Verified Seller',
    })),
  };
}

export async function addWishlistProduct(userId, productId) {
  const [[product]] = await pool.query('SELECT id FROM products WHERE id = ? LIMIT 1', [productId]);
  if (!product) {
    throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  const wishlistId = await ensureWishlistId(userId);
  await pool.query('INSERT IGNORE INTO wishlist_items (wishlist_id, product_id) VALUES (?, ?)', [
    wishlistId,
    productId,
  ]);
  return getWishlistForUser(userId);
}

export async function removeWishlistProduct(userId, productId) {
  const wishlistId = await ensureWishlistId(userId);
  await pool.query('DELETE FROM wishlist_items WHERE wishlist_id = ? AND product_id = ?', [wishlistId, productId]);
  return getWishlistForUser(userId);
}
