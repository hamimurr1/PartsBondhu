import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';
import { logAuditAction } from '../services/audit.service.js';

export function normalizePhoneDigits(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  // Normalize Bangladesh local 017... and +88017... / 88017... cleanly to canonical 8801...
  if (digits.startsWith('01') && digits.length === 11) {
    return `88${digits}`;
  }
  return digits;
}

/**
 * Owner-controlled Super Admin Bootstrap:
 * Never hardcodes credentials in source code or public APIs.
 * Reads SUPER_ADMIN_EMAIL & SUPER_ADMIN_BOOTSTRAP_PASSWORD from process environment or CLI args.
 */
export async function bootstrapSuperAdminAccount({
  name = process.env.SUPER_ADMIN_NAME || 'PartsBondhu Owner',
  email = process.env.SUPER_ADMIN_EMAIL,
  phone = process.env.SUPER_ADMIN_PHONE || null,
  password = process.env.SUPER_ADMIN_BOOTSTRAP_PASSWORD,
} = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('SUPER_ADMIN_EMAIL is required and must be a valid email address.');
  }
  if (cleanPassword.length < 10) {
    throw new Error('SUPER_ADMIN_BOOTSTRAP_PASSWORD must be at least 10 characters long.');
  }

  const passwordHash = await bcrypt.hash(cleanPassword, 12);
  const normPhone = normalizePhoneDigits(phone);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[existing]] = await conn.query('SELECT id, role FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    let userId;

    if (existing) {
      userId = existing.id;
      await conn.query(
        `UPDATE users
         SET name = ?, phone = COALESCE(?, phone), normalized_phone = COALESCE(?, normalized_phone),
             password_hash = ?, role = 'super_admin', is_verified = 1, is_active = 1,
             password_changed_at = NOW()
         WHERE id = ?`,
        [name.trim(), phone, normPhone, passwordHash, userId]
      );
    } else {
      userId = `sadmin-${crypto.randomInt(1000, 9999)}-${Date.now().toString().slice(-4)}`;
      await conn.query(
        `INSERT INTO users
          (id, name, email, phone, normalized_phone, password_hash, role, avatar_url, location, is_verified, is_active, password_changed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'super_admin', ?, 'Dhaka Headquarters', 1, 1, NOW())`,
        [
          userId,
          name.trim(),
          cleanEmail,
          phone,
          normPhone,
          passwordHash,
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        ]
      );
      await conn.query(
        "INSERT IGNORE INTO user_profiles (user_id, preferred_language) VALUES (?, 'en')",
        [userId]
      );
      await conn.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [userId]);
    }

    await logAuditAction(
      {
        actorUserId: userId,
        actorRole: 'super_admin',
        action: 'SUPER_ADMIN_BOOTSTRAPPED',
        entityType: 'user',
        entityId: userId,
        details: { email: cleanEmail, updatedExisting: Boolean(existing) },
      },
      conn
    );

    await conn.commit();
    return { id: userId, email: cleanEmail, role: 'super_admin' };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  bootstrapSuperAdminAccount()
    .then((res) => {
      console.log(`[bootstrap] Super Admin ready: ${res.email} (${res.id})`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(`[bootstrap] Failed: ${err.message}`);
      process.exit(1);
    });
}
