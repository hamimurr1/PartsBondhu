import crypto from 'node:crypto';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import '../config/env.js';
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

export function parseBootstrapCliArgs(argv = process.argv.slice(2)) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i] || '');
    if (arg === '--must-change-password' || arg === '--temporary') {
      opts.mustChangePassword = true;
      continue;
    }
    if (!arg.startsWith('--')) continue;
    const eqIdx = arg.indexOf('=');
    const key = (eqIdx !== -1 ? arg.slice(2, eqIdx) : arg.slice(2)).trim().toLowerCase();
    const val = eqIdx !== -1 ? arg.slice(eqIdx + 1) : argv[i + 1];
    if (eqIdx === -1 && val !== undefined && !String(val).startsWith('--')) {
      i += 1;
    }
    if (key === 'email') opts.email = val;
    else if (key === 'name') opts.name = val;
    else if (key === 'password') opts.password = val;
    else if (key === 'phone') opts.phone = val;
    else if (key === 'must-change-password' || key === 'temporary') {
      opts.mustChangePassword = String(val).toLowerCase() !== 'false';
    }
  }
  return opts;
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
  mustChangePassword = false,
} = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || 'PartsBondhu Owner').trim();
  const cleanPassword = String(password || '');
  const requireChange = Boolean(mustChangePassword);

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('SUPER_ADMIN_EMAIL is required and must be a valid email address.');
  }
  const minLength = requireChange ? 6 : 10;
  if (cleanPassword.length < minLength) {
    throw new Error(
      `Super Admin bootstrap password must be at least ${minLength} characters long.`
    );
  }

  const passwordHash = await bcrypt.hash(cleanPassword, 12);
  const normPhone = normalizePhoneDigits(phone);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[existing]] = await conn.query(
      'SELECT id, name, role, phone, normalized_phone, is_active FROM users WHERE email = ? LIMIT 1',
      [cleanEmail]
    );
    let userId;

    if (existing) {
      userId = existing.id;
      await conn.query(
        `UPDATE users
         SET name = COALESCE(NULLIF(?, ''), name),
             phone = COALESCE(?, phone),
             normalized_phone = COALESCE(?, normalized_phone),
             password_hash = ?,
             role = 'super_admin',
             is_verified = 1,
             is_active = 1,
             suspended_reason = NULL,
             suspended_at = NULL,
             must_change_password = ?,
             password_changed_at = ${requireChange ? 'NULL' : 'NOW()'}
         WHERE id = ?`,
        [cleanName, phone, normPhone, passwordHash, requireChange ? 1 : 0, userId]
      );
    } else {
      userId = `sadmin-${crypto.randomInt(1000, 9999)}-${Date.now().toString().slice(-4)}`;
      await conn.query(
        `INSERT INTO users
          (id, name, email, phone, normalized_phone, password_hash, role, avatar_url, location, is_verified, is_active, must_change_password, password_changed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'super_admin', ?, 'Dhaka Headquarters', 1, 1, ?, ${requireChange ? 'NULL' : 'NOW()'})`,
        [
          userId,
          cleanName,
          cleanEmail,
          phone,
          normPhone,
          passwordHash,
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
          requireChange ? 1 : 0,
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
        details: {
          email: cleanEmail,
          updatedExisting: Boolean(existing),
          previousRole: existing?.role || null,
          mustChangePassword: requireChange,
        },
      },
      conn
    );

    await conn.commit();
    return {
      id: userId,
      email: cleanEmail,
      name: cleanName,
      role: 'super_admin',
      mustChangePassword: requireChange,
      updatedExisting: Boolean(existing),
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  const cliOpts = parseBootstrapCliArgs();
  bootstrapSuperAdminAccount(cliOpts)
    .then(async (res) => {
      console.log(
        `[bootstrap] Super Admin ready: ${res.email} (${res.id}) [role=${res.role}, mustChangePassword=${res.mustChangePassword}]`
      );
      await pool.end().catch(() => {});
      process.exit(0);
    })
    .catch(async (err) => {
      console.error(`[bootstrap] Failed: ${err.message}`);
      await pool.end().catch(() => {});
      process.exit(1);
    });
}
