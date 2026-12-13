import { pool } from '../config/db.js';

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    avatar: row.avatar_url,
    location: row.location,
    isVerified: Boolean(row.is_verified),
    shopId: row.merchant_id || undefined,
    shopName: row.shop_name || undefined,
    merchantApprovalStatus: row.merchant_approval_status || undefined,
    sellerId: row.seller_id || undefined,
    sellerApprovalStatus: row.seller_approval_status || undefined,
    preferredLanguage: row.preferred_language || 'bn',
    createdAt: row.created_at,
  };
}

export async function findUserByEmail(email) {
  const [rows] = await pool.query(
    `SELECT u.*, up.preferred_language,
            m.id AS merchant_id, m.shop_name, m.approval_status AS merchant_approval_status,
            ind.id AS seller_id, ind.approval_status AS seller_approval_status
     FROM users u
     LEFT JOIN user_profiles up ON up.user_id = u.id
     LEFT JOIN merchants m ON m.user_id = u.id
     LEFT JOIN individual_sellers ind ON ind.user_id = u.id
     WHERE u.email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const [rows] = await pool.query(
    `SELECT u.*, up.preferred_language,
            m.id AS merchant_id, m.shop_name, m.approval_status AS merchant_approval_status,
            ind.id AS seller_id, ind.approval_status AS seller_approval_status
     FROM users u
     LEFT JOIN user_profiles up ON up.user_id = u.id
     LEFT JOIN merchants m ON m.user_id = u.id
     LEFT JOIN individual_sellers ind ON ind.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [id]
  );
  return sanitizeUser(rows[0]);
}

export async function createUserWithRole({ id, name, email, phone, passwordHash, role, location, shopName }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const defaultAvatar =
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';

    await conn.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, avatar_url, location, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, name, email, phone, passwordHash, role, defaultAvatar, location, role === 'customer' ? 1 : 0]
    );

    await conn.query(
      `INSERT INTO user_profiles (user_id, preferred_language) VALUES (?, 'bn')`,
      [id]
    );

    if (role === 'merchant') {
      const merchantId = `shop-${Date.now()}`;
      await conn.query(
        `INSERT INTO merchants (id, user_id, shop_name, city, address, location_label, phone, rating, verified, approval_status, badge)
         VALUES (?, ?, ?, ?, ?, ?, ?, 4.5, 0, 'pending', 'New Merchant')`,
        [merchantId, id, shopName || `${name}'s Spare Hub`, location.split(',')[0].trim() || 'Dhaka', location, location, phone]
      );
    } else if (role === 'individual_seller') {
      const sellerId = `ind-${Date.now()}`;
      await conn.query(
        `INSERT INTO individual_sellers (id, user_id, display_name, city, area, phone, nid_verified, approval_status, rating, active_listings)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'pending', 4.5, 0)`,
        [sellerId, id, name, location.split(',')[0].trim() || 'Dhaka', location, phone]
      );
    }

    await conn.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', [id]);
    await conn.query('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', [id]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return findUserById(id);
}
