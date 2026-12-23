import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';

/**
 * Resolves a repair job card alongside authoritative ownership & role permissions.
 * Throws 404 if missing and 403 if the authenticated actor is unauthorized.
 */
export async function assertJobCardAccess(jobCardId, actorUser, conn = pool, { lock = false } = {}) {
  const lockSql = lock ? 'FOR UPDATE' : '';
  const [[row]] = await conn.query(
    `SELECT rjc.*,
            g.owner_user_id AS garage_owner_user_id,
            g.name AS garage_name,
            g.contact_phone AS garage_phone,
            g.address AS garage_address,
            g.city AS garage_city,
            g.area AS garage_area,
            am.user_id AS assigned_mechanic_user_id,
            am.full_name AS assigned_mechanic_name,
            sb.mechanic_id AS booking_mechanic_id,
            bm.user_id AS booking_mechanic_user_id,
            cu.name AS customer_name,
            cu.email AS customer_email,
            cu.phone AS customer_phone
     FROM repair_job_cards rjc
     INNER JOIN service_bookings sb ON sb.id = rjc.booking_id
     INNER JOIN users cu ON cu.id = rjc.customer_id
     LEFT JOIN garages g ON g.id = rjc.garage_id
     LEFT JOIN mechanics am ON am.id = rjc.assigned_mechanic_id
     LEFT JOIN mechanics bm ON bm.id = sb.mechanic_id
     WHERE rjc.id = ? OR rjc.job_card_number = ?
     LIMIT 1 ${lockSql}`,
    [jobCardId, jobCardId]
  );

  if (!row) {
    throw new AppError('Repair job card not found.', 404, 'JOB_CARD_NOT_FOUND');
  }

  const isAdmin = ['admin', 'super_admin'].includes(actorUser?.role);
  const isCustomer = row.customer_id === actorUser?.id;
  const isGarageOwner = Boolean(row.garage_owner_user_id && row.garage_owner_user_id === actorUser?.id);
  const isAssignedMechanic = Boolean(
    (row.assigned_mechanic_user_id && row.assigned_mechanic_user_id === actorUser?.id) ||
      (row.booking_mechanic_user_id && row.booking_mechanic_user_id === actorUser?.id)
  );
  const isProvider = isGarageOwner || isAssignedMechanic;

  if (!isAdmin && !isCustomer && !isProvider) {
    throw new AppError('You do not have permission to access this repair job card.', 403, 'FORBIDDEN');
  }

  return {
    row,
    isAdmin,
    isCustomer,
    isGarageOwner,
    isAssignedMechanic,
    isProvider,
  };
}
