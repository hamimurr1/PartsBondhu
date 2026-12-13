import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { calculateShippingFeeLive } from './shipping.service.js';

async function ensureUserCartId(userId, conn = pool) {
  await conn.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', [userId]);
  const [[cart]] = await conn.query('SELECT id FROM carts WHERE user_id = ? LIMIT 1', [userId]);
  return cart.id;
}

export async function getCartForUser(userId, { city = 'Dhaka', deliveryMethod = 'courier' } = {}) {
  const cartId = await ensureUserCartId(userId);
  const [rows] = await pool.query(
    `SELECT ci.id AS item_id, ci.quantity, ci.created_at,
            p.id AS product_id, p.name, p.name_bn, p.part_number, p.price, p.original_price,
            p.condition_type, p.primary_model, p.status AS product_status, p.approval_status,
            mb.slug AS brand_slug, mb.name AS brand_name,
            inv.stock_quantity, inv.in_stock, inv.warehouse_location,
            m.id AS merchant_id, m.shop_name AS merchant_name, m.location_label AS merchant_location,
            (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     WHERE ci.cart_id = ?
     ORDER BY ci.created_at DESC`,
    [cartId]
  );

  const items = rows.map((row) => {
    const stockCount = Number(row.stock_quantity ?? 0);
    const isAvailable =
      row.product_status === 'active' &&
      row.approval_status === 'approved' &&
      Boolean(row.in_stock) &&
      stockCount > 0;
    const price = Number(row.price);
    const quantity = Number(row.quantity);

    return {
      id: row.item_id,
      productId: row.product_id,
      quantity,
      lineTotal: Math.round(price * quantity * 100) / 100,
      isAvailable,
      stockExceeded: quantity > stockCount,
      product: {
        id: row.product_id,
        name: row.name,
        nameBn: row.name_bn,
        partNumber: row.part_number,
        price,
        originalPrice: row.original_price ? Number(row.original_price) : null,
        condition: row.condition_type,
        brand: row.brand_slug || row.brand_name?.toLowerCase(),
        model: row.primary_model,
        inStock: isAvailable,
        stockCount,
        images: [row.primary_image || 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80'],
        seller: {
          id: row.merchant_id || 'individual',
          name: row.merchant_name || 'Verified Seller',
          location: row.warehouse_location || row.merchant_location || 'Dhaka',
        },
      },
    };
  });

  const subtotal = Math.round(items.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  const deliveryFee = items.length > 0 ? await calculateShippingFeeLive({ city, deliveryMethod, subtotal }) : 0;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;

  return {
    cartId,
    items,
    summary: {
      itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
      uniqueCount: items.length,
      subtotal,
      deliveryFee,
      total,
      currency: 'BDT',
    },
  };
}

export async function addCartItemForUser(userId, { productId, quantity = 1 }) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
    throw new AppError('Quantity must be an integer between 1 and 100.', 400, 'VALIDATION_ERROR');
  }

  const [[product]] = await pool.query(
    `SELECT p.id, p.name, p.status, p.approval_status, inv.stock_quantity, inv.in_stock
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.id = ?
     LIMIT 1`,
    [productId]
  );

  if (!product) {
    throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  if (product.status !== 'active' || product.approval_status !== 'approved') {
    throw new AppError('This product is currently unavailable for purchase.', 400, 'PRODUCT_UNAVAILABLE');
  }

  const available = Number(product.stock_quantity ?? 0);
  if (!product.in_stock || available < 1) {
    throw new AppError(`"${product.name}" is currently out of stock.`, 409, 'OUT_OF_STOCK');
  }

  const cartId = await ensureUserCartId(userId);
  const [[existing]] = await pool.query(
    'SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ? LIMIT 1',
    [cartId, productId]
  );

  const nextQty = (existing ? Number(existing.quantity) : 0) + qty;
  if (nextQty > available) {
    throw new AppError(
      `Only ${available} unit(s) of "${product.name}" available in stock.`,
      409,
      'INSUFFICIENT_STOCK'
    );
  }

  if (existing) {
    await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ?', [nextQty, existing.id]);
  } else {
    await pool.query('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)', [
      cartId,
      productId,
      nextQty,
    ]);
  }

  return getCartForUser(userId);
}

export async function updateCartItemQuantityForUser(userId, cartItemId, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 0 || qty > 100) {
    throw new AppError('Quantity must be between 0 and 100.', 400, 'VALIDATION_ERROR');
  }

  const cartId = await ensureUserCartId(userId);
  const [[item]] = await pool.query(
    `SELECT ci.id, ci.product_id, p.name, p.status, p.approval_status, inv.stock_quantity, inv.in_stock
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE ci.id = ? AND ci.cart_id = ?
     LIMIT 1`,
    [cartItemId, cartId]
  );

  if (!item) {
    throw new AppError('Cart item not found.', 404, 'CART_ITEM_NOT_FOUND');
  }

  if (qty === 0) {
    await pool.query('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [cartItemId, cartId]);
    return getCartForUser(userId);
  }

  const available = Number(item.stock_quantity ?? 0);
  if (item.status !== 'active' || item.approval_status !== 'approved' || !item.in_stock || qty > available) {
    throw new AppError(
      `Only ${available} unit(s) of "${item.name}" are currently available.`,
      409,
      'INSUFFICIENT_STOCK'
    );
  }

  await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?', [qty, cartItemId, cartId]);
  return getCartForUser(userId);
}

export async function removeCartItemForUser(userId, cartItemId) {
  const cartId = await ensureUserCartId(userId);
  const [result] = await pool.query('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [cartItemId, cartId]);
  if (result.affectedRows === 0) {
    throw new AppError('Cart item not found.', 404, 'CART_ITEM_NOT_FOUND');
  }
  return getCartForUser(userId);
}

export async function clearCartForUser(userId, conn = pool) {
  const cartId = await ensureUserCartId(userId, conn);
  await conn.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
  if (conn === pool) {
    return getCartForUser(userId);
  }
  return { cartId, items: [], summary: { itemCount: 0, uniqueCount: 0, subtotal: 0, deliveryFee: 0, total: 0, currency: 'BDT' } };
}
