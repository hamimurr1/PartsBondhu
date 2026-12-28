import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { findUserById, findUserByPhone } from '../models/user.model.js';
import { validateBangladeshiPhone } from '../utils/phoneValidation.js';
import { safeDeleteLocalUpload, validateUploadedImageContent } from '../utils/fileSecurity.js';
import { uploadPath } from '../middleware/upload.middleware.js';
import { logAuditAction } from './audit.service.js';

export async function getCompleteProfileForUser(userId) {
  const user = await findUserById(userId);
  if (!user) throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');

  const [[extProfile]] = await pool.query('SELECT * FROM user_profiles WHERE user_id = ? LIMIT 1', [userId]);
  const [[stats]] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM orders WHERE user_id = ?) AS ordersCount,
       (SELECT COUNT(*) FROM wishlist_items wi INNER JOIN wishlists w ON w.id = wi.wishlist_id WHERE w.user_id = ?) AS wishlistCount,
       (SELECT COUNT(*) FROM addresses WHERE user_id = ?) AS addressesCount`,
    [userId, userId, userId]
  );

  let merchant = null;
  let individualSeller = null;

  if (user.role === 'merchant') {
    const [[m]] = await pool.query('SELECT * FROM merchants WHERE user_id = ? ORDER BY created_at ASC LIMIT 1', [userId]);
    if (m) {
      merchant = {
        id: m.id,
        shopName: m.shop_name,
        shopNameBn: m.shop_name_bn,
        specialty: m.specialty,
        city: m.city,
        address: m.address,
        locationLabel: m.location_label,
        phone: m.phone,
        imageUrl: m.image_url,
        verified: Boolean(m.verified),
        approvalStatus: m.approval_status,
        tradeLicense: m.trade_license,
        openingHours: m.opening_hours,
        rating: Number(m.rating),
      };
    }
  } else if (user.role === 'individual_seller') {
    const [[s]] = await pool.query('SELECT * FROM individual_sellers WHERE user_id = ? LIMIT 1', [userId]);
    if (s) {
      individualSeller = {
        id: s.id,
        displayName: s.display_name,
        city: s.city,
        area: s.area,
        phone: s.phone,
        bio: s.bio,
        nidVerified: Boolean(s.nid_verified),
        approvalStatus: s.approval_status,
        rating: Number(s.rating),
        activeListings: Number(s.active_listings),
      };
    }
  }

  return {
    user,
    profile: {
      bio: extProfile?.bio || '',
      preferredLanguage: extProfile?.preferred_language || user.preferredLanguage || 'bn',
      defaultVehicleBrand: extProfile?.default_vehicle_brand || '',
      defaultVehicleModel: extProfile?.default_vehicle_model || '',
    },
    summaries: {
      ordersCount: Number(stats?.ordersCount || 0),
      wishlistCount: Number(stats?.wishlistCount || 0),
      addressesCount: Number(stats?.addressesCount || 0),
    },
    merchant,
    individualSeller,
  };
}

export async function updateCompleteProfileForUser(userId, body = {}, { ipAddress = null } = {}) {
  const [[current]] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!current) throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');

  const nextName = body.name !== undefined ? String(body.name).trim() : current.name;
  if (nextName.length < 2 || nextName.length > 120) {
    throw new AppError('Full name must be between 2 and 120 characters.', 400, 'VALIDATION_ERROR');
  }

  let nextPhone = current.phone;
  let nextNormPhone = current.normalized_phone;
  if (body.phone !== undefined) {
    const trimmed = String(body.phone || '').trim();
    if (trimmed) {
      const phoneCheck = validateBangladeshiPhone(trimmed);
      if (!phoneCheck.valid) {
        throw new AppError(phoneCheck.error, 400, 'INVALID_PHONE_NUMBER');
      }
      const existingOwner = await findUserByPhone(phoneCheck.canonical);
      if (existingOwner && existingOwner.id !== userId) {
        throw new AppError('This phone number is already registered with another account.', 409, 'PHONE_EXISTS');
      }
      nextPhone = phoneCheck.e164;
      nextNormPhone = phoneCheck.canonical;
    } else {
      nextPhone = null;
      nextNormPhone = null;
    }
  }

  const nextLocation = body.location !== undefined ? String(body.location).trim().slice(0, 160) : current.location;

  await pool.query(
    'UPDATE users SET name = ?, phone = ?, normalized_phone = ?, location = ? WHERE id = ?',
    [nextName, nextPhone, nextNormPhone, nextLocation, userId]
  );

  await pool.query('INSERT IGNORE INTO user_profiles (user_id) VALUES (?)', [userId]);
  const [[currExt]] = await pool.query('SELECT * FROM user_profiles WHERE user_id = ? LIMIT 1', [userId]);

  await pool.query(
    `UPDATE user_profiles
     SET bio = ?, preferred_language = ?, default_vehicle_brand = ?, default_vehicle_model = ?
     WHERE user_id = ?`,
    [
      body.bio !== undefined ? String(body.bio || '').trim().slice(0, 500) : currExt?.bio || null,
      ['bn', 'en'].includes(body.preferredLanguage) ? body.preferredLanguage : currExt?.preferred_language || 'bn',
      body.defaultVehicleBrand !== undefined
        ? String(body.defaultVehicleBrand || '').trim().slice(0, 80)
        : currExt?.default_vehicle_brand || null,
      body.defaultVehicleModel !== undefined
        ? String(body.defaultVehicleModel || '').trim().slice(0, 100)
        : currExt?.default_vehicle_model || null,
      userId,
    ]
  );

  await logAuditAction({
    actorUserId: userId,
    actorRole: current.role,
    action: 'PROFILE_UPDATED',
    entityType: 'user',
    entityId: userId,
    ipAddress,
    details: { updatedFields: Object.keys(body) },
  });

  return getCompleteProfileForUser(userId);
}

export async function updateProfileAvatarForUser(userId, file, { ipAddress = null } = {}) {
  if (!file) {
    throw new AppError('Please choose a valid JPG, PNG, or WebP profile image to upload.', 400, 'FILE_REQUIRED');
  }

  await validateUploadedImageContent(file, { allowGif: false, maxBytes: 2 * 1024 * 1024 });

  const [[current]] = await pool.query('SELECT id, role, avatar_url FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!current) throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');

  const nextUrl = `/uploads/avatars/${file.filename}`;
  await pool.query('UPDATE users SET avatar_url = ? WHERE id = ?', [nextUrl, userId]);

  if (current.role === 'merchant') {
    await pool.query('UPDATE merchants SET image_url = ? WHERE user_id = ?', [nextUrl, userId]);
  }

  await safeDeleteLocalUpload(current.avatar_url, uploadPath);

  await logAuditAction({
    actorUserId: userId,
    actorRole: current.role,
    action: 'PROFILE_AVATAR_UPDATED',
    entityType: 'user',
    entityId: userId,
    ipAddress,
  });

  return getCompleteProfileForUser(userId);
}
