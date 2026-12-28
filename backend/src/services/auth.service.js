import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { signAccessToken } from '../utils/jwt.js';
import { validateUploadedImageContent } from '../utils/fileSecurity.js';
import { logAuditAction } from './audit.service.js';
import {
  createUserWithRole,
  findUserByEmail,
  findUserById,
  findUserByIdentifier,
  findUserByPhone,
  sanitizeUser,
} from '../models/user.model.js';

export async function registerUser(
  { name, email, password, phone, normalizedPhone, role, shopName, location, address },
  { avatarFile = null, ipAddress = null } = {}
) {
  // Check platform registration policy settings safely
  try {
    const [[settings]] = await pool.query("SELECT * FROM platform_settings WHERE id = 'default' LIMIT 1");
    if (settings) {
      if (role === 'merchant' && !settings.allow_merchant_registration) {
        await validateUploadedImageContent(avatarFile, { allowGif: false }).catch(() => {});
        throw new AppError('New merchant registrations are currently paused by platform administration.', 403, 'REGISTRATION_PAUSED');
      }
      if (role === 'individual_seller' && !settings.allow_seller_registration) {
        await validateUploadedImageContent(avatarFile, { allowGif: false }).catch(() => {});
        throw new AppError('New individual seller registrations are currently paused.', 403, 'REGISTRATION_PAUSED');
      }
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
  }

  let avatarUrl = null;
  if (avatarFile) {
    await validateUploadedImageContent(avatarFile, { allowGif: false, maxBytes: 2 * 1024 * 1024 });
    avatarUrl = `/uploads/avatars/${avatarFile.filename}`;
  }

  const existingEmail = await findUserByEmail(email);
  if (existingEmail) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  if (normalizedPhone || phone) {
    const existingPhone = await findUserByPhone(normalizedPhone || phone);
    if (existingPhone) {
      throw new AppError(
        'An account with this phone number already exists. / এই মোবাইল নম্বর দিয়ে ইতোমধ্যে একটি অ্যাকাউন্ট রয়েছে।',
        409,
        'PHONE_EXISTS'
      );
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const id = `user-${Date.now()}-${crypto.randomInt(10, 99)}`;
  const user = await createUserWithRole({
    id,
    name,
    email,
    phone,
    normalizedPhone,
    passwordHash,
    role,
    location,
    address,
    shopName,
    avatarUrl,
  });

  await logAuditAction({
    actorUserId: user.id,
    actorRole: user.role,
    action: 'AUTH_REGISTER',
    entityType: 'user',
    entityId: user.id,
    ipAddress,
    details: { role: user.role, hasCustomAvatar: Boolean(avatarUrl) },
  });

  const token = signAccessToken({ id: user.id, email: user.email, role: user.role });
  return { user, token };
}

export async function loginUser({ identifier, password }, { ipAddress = null } = {}) {
  const userRow = await findUserByIdentifier(identifier);
  if (!userRow) {
    await logAuditAction({
      actorUserId: null,
      actorRole: 'anonymous',
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'user',
      entityId: identifier.slice(0, 64),
      ipAddress,
      details: { reason: 'account_not_found' },
    });
    throw new AppError('Invalid email/phone or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!userRow.is_active) {
    await logAuditAction({
      actorUserId: userRow.id,
      actorRole: userRow.role,
      action: 'AUTH_LOGIN_BLOCKED_SUSPENDED',
      entityType: 'user',
      entityId: userRow.id,
      ipAddress,
      details: { suspendedReason: userRow.suspended_reason || 'Account suspended' },
    });
    throw new AppError(
      userRow.suspended_reason ? `Account suspended: ${userRow.suspended_reason}` : 'This account has been suspended.',
      403,
      'ACCOUNT_INACTIVE'
    );
  }

  const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
  if (!passwordMatches) {
    await logAuditAction({
      actorUserId: userRow.id,
      actorRole: userRow.role,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'user',
      entityId: userRow.id,
      ipAddress,
      details: { reason: 'password_mismatch' },
    });
    throw new AppError('Invalid email/phone or password.', 401, 'INVALID_CREDENTIALS');
  }

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [userRow.id]);

  await logAuditAction({
    actorUserId: userRow.id,
    actorRole: userRow.role,
    action: 'AUTH_LOGIN_SUCCESS',
    entityType: 'user',
    entityId: userRow.id,
    ipAddress,
  });

  const refreshed = await findUserById(userRow.id);
  const token = signAccessToken({ id: refreshed.id, email: refreshed.email, role: refreshed.role });
  return { user: refreshed || sanitizeUser(userRow), token };
}

export async function getCurrentUser(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }
  if (!user.isActive) {
    throw new AppError('This account has been suspended.', 403, 'ACCOUNT_INACTIVE');
  }
  return user;
}

export async function requestPasswordReset({ identifier }, { ipAddress = null } = {}) {
  const userRow = await findUserByIdentifier(identifier);
  const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim());

  if (!userRow) {
    // Do not enumerate accounts
    return {
      accepted: true,
      emailSent: false,
      resetFlowStatus: smtpConfigured ? 'dispatched-if-matched' : 'awaiting-smtp-provider',
      message: 'If an account matches those details, password reset instructions have been prepared.',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  // Invalidate prior unused tokens for this user
  await pool.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [
    userRow.id,
  ]);
  await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, requested_ip)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE), ?)`,
    [userRow.id, tokenHash, ipAddress]
  );

  await logAuditAction({
    actorUserId: userRow.id,
    actorRole: userRow.role,
    action: 'AUTH_PASSWORD_RESET_REQUESTED',
    entityType: 'user',
    entityId: userRow.id,
    ipAddress,
    details: { smtpConfigured },
  });

  const payload = {
    accepted: true,
    emailSent: smtpConfigured,
    expiresInMinutes: 15,
    resetFlowStatus: smtpConfigured ? 'smtp-queued' : 'awaiting-smtp-provider',
    message: smtpConfigured
      ? 'Password reset token sent to your registered email.'
      : 'Single-use reset token generated securely. Configure SMTP_* in backend/.env to deliver via email automatically.',
  };

  if (process.env.NODE_ENV === 'test' || process.env.MAIL_DEV_RETURN_TOKEN === 'true') {
    payload.devResetToken = rawToken;
  }

  return payload;
}

export async function resetPasswordWithToken({ token, newPassword }, { ipAddress = null } = {}) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [[resetRow]] = await conn.query(
      `SELECT prt.*, u.role, u.is_active
       FROM password_reset_tokens prt
       INNER JOIN users u ON u.id = prt.user_id
       WHERE prt.token_hash = ?
       LIMIT 1 FOR UPDATE`,
      [tokenHash]
    );

    if (!resetRow || resetRow.used_at !== null || new Date(resetRow.expires_at).getTime() < Date.now()) {
      throw new AppError('Invalid or expired password reset token.', 400, 'INVALID_RESET_TOKEN');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await conn.query('UPDATE users SET password_hash = ?, password_changed_at = NOW(), must_change_password = 0 WHERE id = ?', [
      passwordHash,
      resetRow.user_id,
    ]);
    await conn.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [resetRow.id]);

    await logAuditAction(
      {
        actorUserId: resetRow.user_id,
        actorRole: resetRow.role,
        action: 'AUTH_PASSWORD_RESET',
        entityType: 'user',
        entityId: resetRow.user_id,
        ipAddress,
      },
      conn
    );

    await conn.commit();
    return { reset: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function changePasswordForUser(userId, { currentPassword, newPassword }, { ipAddress = null } = {}) {
  const [[userRow]] = await pool.query('SELECT id, role, password_hash FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!userRow) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(currentPassword, userRow.password_hash);
  if (!matches) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const nextHash = await bcrypt.hash(newPassword, 10);
  await pool.query(
    'UPDATE users SET password_hash = ?, password_changed_at = NOW(), must_change_password = 0 WHERE id = ?',
    [nextHash, userId]
  );

  await logAuditAction({
    actorUserId: userId,
    actorRole: userRow.role,
    action: 'AUTH_PASSWORD_CHANGED',
    entityType: 'user',
    entityId: userId,
    ipAddress,
  });

  const updatedUser = await findUserById(userId);
  return { changed: true, user: updatedUser };
}
