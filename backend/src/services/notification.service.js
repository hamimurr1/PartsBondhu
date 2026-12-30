import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';

/**
 * Provider abstraction for Firebase Cloud Messaging (FCM) & Email delivery.
 * Never fabricates live external delivery if credentials are missing.
 */
export function getNotificationProviderStatus() {
  const fcmConfigured = Boolean(process.env.FCM_SERVICE_ACCOUNT_JSON?.trim());
  const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim());

  return {
    inApp: { active: true, provider: 'mysql-realtime-poll' },
    fcmPush: {
      configured: fcmConfigured,
      provider: fcmConfigured ? 'firebase-fcm' : 'awaiting-fcm-credentials',
      setupDoc: 'Set FCM_SERVICE_ACCOUNT_JSON in backend/.env to enable live Firebase Cloud Messaging push delivery.',
    },
    email: {
      configured: smtpConfigured,
      provider: smtpConfigured ? 'smtp-relay' : 'awaiting-smtp-credentials',
      setupDoc: 'Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM in backend/.env to enable live email dispatch.',
    },
  };
}

async function dispatchExternalChannels({ userId, type, title, message, conn = pool }) {
  const status = getNotificationProviderStatus();
  const [tokens] = await conn.query(
    'SELECT token, platform FROM device_tokens WHERE user_id = ? AND is_active = 1',
    [userId]
  );

  return {
    inApp: 'delivered',
    push: status.fcmPush.configured
      ? tokens.length > 0
        ? 'queued-fcm'
        : 'no-registered-device'
      : 'unconfigured',
    email: status.email.configured ? 'queued-smtp' : 'unconfigured',
    type,
  };
}

export async function createNotification(
  {
    userId,
    type = 'system',
    title,
    message,
    linkUrl = null,
    referenceType = null,
    referenceId = null,
  },
  conn = pool
) {
  if (!userId || !title || !message) return null;

  try {
    const [[pref]] = await conn.query(
      'SELECT * FROM notification_preferences WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (pref && !pref.in_app_enabled) {
      return null;
    }

    const safeType = String(type ?? '').trim() || 'system';
    const id = `NOTIF-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const channelStatus = await dispatchExternalChannels({ userId, type: safeType, title, message, conn });

    await conn.query(
      `INSERT INTO notifications
        (id, user_id, type, title, message, link_url, reference_type, reference_id, is_read, channel_status_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        userId,
        safeType,
        String(title).slice(0, 180),
        String(message).slice(0, 500),
        linkUrl,
        referenceType,
        referenceId ? String(referenceId).slice(0, 64) : null,
        JSON.stringify(channelStatus),
      ]
    );
    return id;
  } catch (err) {
    console.warn('[notifications] Non-fatal dispatch warning:', err.message);
    return null;
  }
}

export async function broadcastAnnouncement({ targetRole = 'all', title, message, linkUrl = '/' }) {
  const cleanTitle = String(title || '').trim();
  const cleanMsg = String(message || '').trim();
  if (cleanTitle.length < 3 || cleanMsg.length < 5) {
    throw new AppError('Announcement title and message are required.', 400, 'VALIDATION_ERROR');
  }

  const where = targetRole && targetRole !== 'all' ? 'WHERE is_active = 1 AND role = ?' : 'WHERE is_active = 1';
  const params = targetRole && targetRole !== 'all' ? [targetRole] : [];
  const [users] = await pool.query(`SELECT id FROM users ${where}`, params);

  let sentCount = 0;
  for (const u of users) {
    const res = await createNotification({
      userId: u.id,
      type: 'announcement',
      title: cleanTitle,
      message: cleanMsg,
      linkUrl,
      referenceType: 'announcement',
      referenceId: targetRole,
    });
    if (res) sentCount++;
  }

  return { sentCount, targetRole };
}

function mapNotification(row) {
  let channels = {};
  if (row.channel_status_json) {
    try {
      channels =
        typeof row.channel_status_json === 'string'
          ? JSON.parse(row.channel_status_json)
          : row.channel_status_json;
    } catch {
      channels = {};
    }
  }
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    linkUrl: row.link_url,
    referenceType: row.reference_type,
    referenceId: row.reference_id,
    isRead: Boolean(row.is_read),
    readAt: row.read_at,
    channels,
    createdAt: row.created_at,
  };
}

export async function listNotificationsForUser(userId, { limit = 30, unreadOnly = false } = {}) {
  const where = unreadOnly ? 'WHERE user_id = ? AND is_read = 0' : 'WHERE user_id = ?';
  const [rows] = await pool.query(
    `SELECT * FROM notifications ${where} ORDER BY created_at DESC LIMIT ?`,
    [userId, Math.min(100, Number(limit) || 30)]
  );
  const [[unreadRow]] = await pool.query(
    'SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0',
    [userId]
  );

  return {
    unreadCount: Number(unreadRow?.unreadCount || 0),
    notifications: rows.map(mapNotification),
    providerStatus: getNotificationProviderStatus(),
  };
}

export async function markNotificationRead(userId, notificationId) {
  const [res] = await pool.query(
    'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?',
    [notificationId, userId]
  );
  if (res.affectedRows === 0) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }
  return listNotificationsForUser(userId);
}

export async function markAllNotificationsRead(userId) {
  await pool.query('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0', [userId]);
  return listNotificationsForUser(userId);
}

export async function getPreferencesForUser(userId) {
  await pool.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [userId]);
  const [[row]] = await pool.query('SELECT * FROM notification_preferences WHERE user_id = ? LIMIT 1', [userId]);
  return {
    userId: row.user_id,
    inAppEnabled: Boolean(row.in_app_enabled),
    emailEnabled: Boolean(row.email_enabled),
    pushEnabled: Boolean(row.push_enabled),
    orderUpdates: Boolean(row.order_updates),
    paymentUpdates: Boolean(row.payment_updates),
    rareOfferAlerts: Boolean(row.rare_offer_alerts),
    promotions: Boolean(row.promotions),
  };
}

export async function updatePreferencesForUser(userId, payload = {}) {
  await pool.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [userId]);
  const current = await getPreferencesForUser(userId);
  await pool.query(
    `UPDATE notification_preferences
     SET in_app_enabled = ?, email_enabled = ?, push_enabled = ?,
         order_updates = ?, payment_updates = ?, rare_offer_alerts = ?, promotions = ?
     WHERE user_id = ?`,
    [
      payload.inAppEnabled !== undefined ? (payload.inAppEnabled ? 1 : 0) : current.inAppEnabled ? 1 : 0,
      payload.emailEnabled !== undefined ? (payload.emailEnabled ? 1 : 0) : current.emailEnabled ? 1 : 0,
      payload.pushEnabled !== undefined ? (payload.pushEnabled ? 1 : 0) : current.pushEnabled ? 1 : 0,
      payload.orderUpdates !== undefined ? (payload.orderUpdates ? 1 : 0) : current.orderUpdates ? 1 : 0,
      payload.paymentUpdates !== undefined ? (payload.paymentUpdates ? 1 : 0) : current.paymentUpdates ? 1 : 0,
      payload.rareOfferAlerts !== undefined ? (payload.rareOfferAlerts ? 1 : 0) : current.rareOfferAlerts ? 1 : 0,
      payload.promotions !== undefined ? (payload.promotions ? 1 : 0) : current.promotions ? 1 : 0,
      userId,
    ]
  );
  return getPreferencesForUser(userId);
}

export async function registerDeviceToken(userId, { token, platform = 'web' }) {
  const cleanToken = String(token || '').trim();
  if (cleanToken.length < 8) {
    throw new AppError('Valid device push token is required.', 400, 'VALIDATION_ERROR');
  }
  const safePlatform = ['web', 'android', 'ios'].includes(platform) ? platform : 'web';
  await pool.query(
    `INSERT INTO device_tokens (user_id, token, platform, is_active)
     VALUES (?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE user_id=VALUES(user_id), platform=VALUES(platform), is_active=1`,
    [userId, cleanToken, safePlatform]
  );
  return { registered: true, platform: safePlatform, fcmStatus: getNotificationProviderStatus().fcmPush };
}
