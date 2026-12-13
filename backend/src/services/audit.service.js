import { pool } from '../config/db.js';

export function extractClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return String(req.ip || req.socket?.remoteAddress || '').slice(0, 64) || null;
}

/**
 * Records a tamper-resistant audit trail event for critical mutations
 * (orders, payments, stock adjustments, product approvals, offers).
 */
export async function logAuditAction(
  {
    actorUserId = null,
    actorRole = null,
    action,
    entityType,
    entityId = null,
    ipAddress = null,
    details = null,
  },
  conn = pool
) {
  try {
    await conn.query(
      `INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, ip_address, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        actorUserId,
        actorRole,
        String(action || '').slice(0, 100),
        String(entityType || '').slice(0, 60),
        entityId ? String(entityId).slice(0, 64) : null,
        ipAddress ? String(ipAddress).slice(0, 64) : null,
        details ? JSON.stringify(details) : null,
      ]
    );
  } catch (err) {
    // Audit logging should never crash an already-committed operation
    console.warn('[audit] Failed to write audit log:', err.message);
  }
}
