import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { normalizePhoneDigits } from '../utils/bootstrapSuperAdmin.js';

function isSameText(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

const CITY_COORD_FALLBACKS = {
  dhaka: { lat: 23.8103, lng: 90.4125 },
  gazipur: { lat: 23.9999, lng: 90.4203 },
  narayanganj: { lat: 23.6238, lng: 90.4996 },
  narsingdi: { lat: 23.9209, lng: 90.7176 },
  cumilla: { lat: 23.4607, lng: 91.1809 },
  chattogram: { lat: 22.3569, lng: 91.7832 },
  sylhet: { lat: 24.8949, lng: 91.8687 },
  rajshahi: { lat: 24.3745, lng: 88.6042 },
  bogura: { lat: 24.8465, lng: 89.3776 },
};

async function resolveLocationAndArea(conn, location, address) {
  const parts = String(location || 'Dhaka')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const firstPart = parts[0] || 'Dhaka';
  const secondPart = parts[1] || '';

  // Support both "Dhaka" (+ optional street address) and "Uttara, Dhaka" formats
  let cityName = firstPart;
  let areaName = address?.trim() || secondPart || firstPart;

  if (secondPart) {
    const [[secondIsCity]] = await conn.query(
      'SELECT city FROM service_areas WHERE is_active = 1 AND LOWER(city) = LOWER(?) LIMIT 1',
      [secondPart]
    );
    if (secondIsCity) {
      cityName = secondIsCity.city;
      areaName = firstPart;
    }
  }

  const [[matchedArea]] = await conn.query(
    `SELECT id, city, area_name, latitude, longitude FROM service_areas
     WHERE is_active = 1
       AND (LOWER(city) = LOWER(?) OR LOWER(area_name) LIKE LOWER(?))
     ORDER BY
       (LOWER(city) = LOWER(?) AND LOWER(area_name) LIKE LOWER(?)) DESC,
       (LOWER(area_name) LIKE LOWER(?)) DESC,
       (LOWER(city) = LOWER(?)) DESC,
       id ASC
     LIMIT 1`,
    [cityName, `%${areaName}%`, cityName, `%${areaName}%`, `%${areaName}%`, cityName]
  );

  const fallback = CITY_COORD_FALLBACKS[cityName.toLowerCase()] || CITY_COORD_FALLBACKS.dhaka;
  return {
    cityName: matchedArea && isSameText(matchedArea.city, cityName) ? matchedArea.city : cityName,
    areaName: areaName || cityName,
    serviceAreaId: matchedArea?.id || null,
    latitude: matchedArea?.latitude ?? fallback.lat,
    longitude: matchedArea?.longitude ?? fallback.lng,
  };
}

export const DEFAULT_USER_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    avatar: row.avatar_url || DEFAULT_USER_AVATAR,
    location: row.location,
    isVerified: Boolean(row.is_verified),
    isActive: row.is_active !== undefined ? Boolean(row.is_active) : true,
    shopId: row.merchant_id || undefined,
    shopName: row.shop_name || undefined,
    merchantApprovalStatus: row.merchant_approval_status || undefined,
    sellerId: row.seller_id || undefined,
    sellerApprovalStatus: row.seller_approval_status || undefined,
    garageId: row.garage_id || undefined,
    garageName: row.garage_name || undefined,
    garageVerificationStatus: row.garage_verification_status || undefined,
    mechanicId: row.mechanic_id || undefined,
    mechanicVerificationStatus: row.mechanic_verification_status || undefined,
    preferredLanguage: row.preferred_language || 'bn',
    lastLoginAt: row.last_login_at || null,
    passwordChangedAt: row.password_changed_at || null,
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: row.created_at,
  };
}

export async function findUserByEmail(email) {
  const [rows] = await pool.query(
    `SELECT u.*, up.preferred_language,
            m.id AS merchant_id, m.shop_name, m.approval_status AS merchant_approval_status,
            ind.id AS seller_id, ind.approval_status AS seller_approval_status,
            g.id AS garage_id, g.name AS garage_name, g.verification_status AS garage_verification_status,
            mech.id AS mechanic_id, mech.verification_status AS mechanic_verification_status
     FROM users u
     LEFT JOIN user_profiles up ON up.user_id = u.id
     LEFT JOIN merchants m ON m.user_id = u.id
     LEFT JOIN individual_sellers ind ON ind.user_id = u.id
     LEFT JOIN garages g ON g.owner_user_id = u.id
     LEFT JOIN mechanics mech ON mech.user_id = u.id
     WHERE u.email = ?
     LIMIT 1`,
    [String(email || '').trim().toLowerCase()]
  );
  return rows[0] || null;
}

export async function findUserByPhone(phone) {
  const norm = normalizePhoneDigits(phone);
  if (!norm) return null;
  const [rows] = await pool.query(
    `SELECT u.*, up.preferred_language,
            m.id AS merchant_id, m.shop_name, m.approval_status AS merchant_approval_status,
            ind.id AS seller_id, ind.approval_status AS seller_approval_status,
            g.id AS garage_id, g.name AS garage_name, g.verification_status AS garage_verification_status,
            mech.id AS mechanic_id, mech.verification_status AS mechanic_verification_status
     FROM users u
     LEFT JOIN user_profiles up ON up.user_id = u.id
     LEFT JOIN merchants m ON m.user_id = u.id
     LEFT JOIN individual_sellers ind ON ind.user_id = u.id
     LEFT JOIN garages g ON g.owner_user_id = u.id
     LEFT JOIN mechanics mech ON mech.user_id = u.id
     WHERE u.normalized_phone = ?
     LIMIT 1`,
    [norm]
  );
  return rows[0] || null;
}

export async function findUserByIdentifier(identifier) {
  const trimmed = String(identifier || '').trim();
  if (!trimmed) return null;
  if (trimmed.includes('@')) {
    return findUserByEmail(trimmed.toLowerCase());
  }
  const byPhone = await findUserByPhone(trimmed);
  if (byPhone) return byPhone;
  return findUserByEmail(trimmed.toLowerCase());
}

export async function findUserById(id) {
  const [rows] = await pool.query(
    `SELECT u.*, up.preferred_language,
            m.id AS merchant_id, m.shop_name, m.approval_status AS merchant_approval_status,
            ind.id AS seller_id, ind.approval_status AS seller_approval_status,
            g.id AS garage_id, g.name AS garage_name, g.verification_status AS garage_verification_status,
            mech.id AS mechanic_id, mech.verification_status AS mechanic_verification_status
     FROM users u
     LEFT JOIN user_profiles up ON up.user_id = u.id
     LEFT JOIN merchants m ON m.user_id = u.id
     LEFT JOIN individual_sellers ind ON ind.user_id = u.id
     LEFT JOIN garages g ON g.owner_user_id = u.id
     LEFT JOIN mechanics mech ON mech.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [id]
  );
  return sanitizeUser(rows[0]);
}

export async function createUserWithRole({
  id,
  name,
  email,
  phone,
  normalizedPhone = null,
  passwordHash,
  role,
  location,
  address = null,
  shopName,
  avatarUrl = null,
}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const finalAvatar = avatarUrl || DEFAULT_USER_AVATAR;
    const normPhone = normalizedPhone || normalizePhoneDigits(phone);

    await conn.query(
      `INSERT INTO users
        (id, name, email, phone, normalized_phone, password_hash, role, avatar_url, location, is_verified, is_active, password_changed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
      [id, name, email, phone, normPhone, passwordHash, role, finalAvatar, location, role === 'customer' ? 1 : 0]
    );

    await conn.query(`INSERT INTO user_profiles (user_id, preferred_language) VALUES (?, 'bn')`, [id]);

    if (address && address.trim().length >= 4) {
      await conn.query(
        `INSERT INTO addresses (user_id, label, recipient_name, phone, city, street_address, is_default)
         VALUES (?, 'Primary Address', ?, ?, ?, ?, 1)`,
        [id, name, phone || '+880', location.split(',')[0].trim() || 'Dhaka', address.trim()]
      );
    }

    if (role === 'merchant') {
      const merchantId = `shop-${Date.now()}`;
      await conn.query(
        `INSERT INTO merchants (id, user_id, shop_name, city, address, location_label, phone, image_url, rating, verified, approval_status, badge)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 4.5, 0, 'pending', 'New Merchant')`,
        [
          merchantId,
          id,
          shopName || `${name}'s Spare Hub`,
          location.split(',')[0].trim() || 'Dhaka',
          address || location,
          location,
          phone,
          finalAvatar,
        ]
      );
    } else if (role === 'individual_seller') {
      const sellerId = `ind-${Date.now()}`;
      await conn.query(
        `INSERT INTO individual_sellers (id, user_id, display_name, city, area, phone, nid_verified, approval_status, rating, active_listings)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'pending', 4.5, 0)`,
        [sellerId, id, name, location.split(',')[0].trim() || 'Dhaka', address || location, phone]
      );
    } else if (role === 'garage_owner') {
      const garageId = `gar-${Date.now()}-${crypto.randomInt(10, 99)}`;
      const finalGarageName = (shopName && shopName.trim().length >= 2)
        ? shopName.trim()
        : `${name}'s Auto Garage`;
      const baseSlug = `${finalGarageName}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 60);
      const { cityName, areaName, serviceAreaId, latitude, longitude } = await resolveLocationAndArea(
        conn,
        location,
        address
      );

      await conn.query(
        `INSERT INTO garages
          (id, owner_user_id, name, slug, contact_phone, contact_email, address, city, area, service_area_id, latitude, longitude, logo_url, verification_status, is_active, rating, reviews_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1, 0.00, 0)`,
        [
          garageId,
          id,
          finalGarageName,
          `${baseSlug || 'garage'}-${Date.now().toString().slice(-5)}`,
          phone || '+880',
          email,
          address || location,
          cityName,
          areaName,
          serviceAreaId,
          latitude,
          longitude,
          finalAvatar,
        ]
      );
    } else if (role === 'mechanic') {
      const mechId = `mech-${Date.now()}-${crypto.randomInt(10, 99)}`;
      const { cityName, areaName, serviceAreaId, latitude, longitude } = await resolveLocationAndArea(
        conn,
        location,
        address
      );

      await conn.query(
        `INSERT INTO mechanics
          (id, user_id, full_name, profile_photo_url, phone, city, area, service_area_id, latitude, longitude, is_independent, is_available, verification_status, rating, reviews_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'pending', 0.00, 0)`,
        [
          mechId,
          id,
          name,
          finalAvatar,
          phone || '+880',
          cityName,
          areaName,
          serviceAreaId,
          latitude,
          longitude,
        ]
      );
    }

    await conn.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', [id]);
    await conn.query('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', [id]);
    await conn.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [id]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return findUserById(id);
}
