import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';

export async function getVehicleRepairHistory(vehicleId, actorUser) {
  const [[vehicle]] = await pool.query('SELECT * FROM customer_vehicles WHERE id = ? LIMIT 1', [vehicleId]);
  if (!vehicle) {
    throw new AppError('Vehicle profile not found.', 404, 'VEHICLE_NOT_FOUND');
  }

  const isAdmin = ['admin', 'super_admin'].includes(actorUser?.role);
  if (vehicle.user_id !== actorUser?.id && !isAdmin) {
    throw new AppError('You do not have permission to view another customer vehicle history.', 403, 'FORBIDDEN');
  }

  const [bookings] = await pool.query(
    `SELECT sb.*, g.name AS garage_name, m.full_name AS mechanic_name, rjc.id AS job_card_id, rjc.job_card_number
     FROM service_bookings sb
     LEFT JOIN garages g ON g.id = sb.garage_id
     LEFT JOIN mechanics m ON m.id = sb.mechanic_id
     LEFT JOIN repair_job_cards rjc ON rjc.booking_id = sb.id
     WHERE sb.customer_vehicle_id = ?
     ORDER BY sb.created_at DESC`,
    [vehicle.id]
  );

  const [jobCards] = await pool.query(
    `SELECT rjc.*, g.name AS garage_name, g.city AS garage_city, m.full_name AS mechanic_name,
            ri.id AS invoice_id, ri.invoice_number, ri.total_amount, ri.amount_paid, ri.amount_due, ri.payment_status
     FROM repair_job_cards rjc
     LEFT JOIN garages g ON g.id = rjc.garage_id
     LEFT JOIN mechanics m ON m.id = rjc.assigned_mechanic_id
     LEFT JOIN repair_invoices ri ON ri.job_card_id = rjc.id
     WHERE rjc.vehicle_id = ?
     ORDER BY rjc.created_at DESC`,
    [vehicle.id]
  );

  const jobIds = jobCards.map((j) => j.id);
  let tasks = [];
  let parts = [];
  let labour = [];
  let invoices = [];
  let warranties = [];

  if (jobIds.length > 0) {
    const ph = jobIds.map(() => '?').join(',');
    const [[tRows], [pRows], [lRows], [iRows], [wRows]] = await Promise.all([
      pool.query(`SELECT * FROM repair_job_tasks WHERE job_card_id IN (${ph}) ORDER BY created_at ASC`, jobIds),
      pool.query(`SELECT * FROM repair_job_parts WHERE job_card_id IN (${ph}) ORDER BY created_at ASC`, jobIds),
      pool.query(`SELECT * FROM repair_labour_charges WHERE job_card_id IN (${ph}) ORDER BY created_at ASC`, jobIds),
      pool.query(`SELECT * FROM repair_invoices WHERE job_card_id IN (${ph}) ORDER BY created_at DESC`, jobIds),
      pool.query(`SELECT * FROM repair_warranties WHERE vehicle_id = ? OR job_card_id IN (${ph}) ORDER BY end_date DESC`, [vehicle.id, ...jobIds]),
    ]);
    tasks = tRows;
    parts = pRows;
    labour = lRows;
    invoices = iRows;
    warranties = wRows;
  } else {
    const [wRows] = await pool.query('SELECT * FROM repair_warranties WHERE vehicle_id = ? ORDER BY end_date DESC', [vehicle.id]);
    warranties = wRows;
  }

  const totalSpend = Math.round(invoices.reduce((sum, i) => sum + Number(i.amount_paid || 0), 0) * 100) / 100;
  const outstandingDue = Math.round(invoices.reduce((sum, i) => sum + Number(i.amount_due || 0), 0) * 100) / 100;
  const activeWarrantiesCount = warranties.filter((w) => w.warranty_status === 'active' && new Date(w.end_date) >= new Date()).length;

  return {
    vehicle,
    summary: {
      totalBookings: bookings.length,
      totalRepairs: jobCards.length,
      completedRepairs: jobCards.filter((j) => ['completed', 'invoiced', 'closed'].includes(j.repair_status)).length,
      totalSpend,
      outstandingDue,
      activeWarrantiesCount,
    },
    bookings,
    repairs: jobCards.map((j) => ({
      ...j,
      tasks: tasks.filter((t) => t.job_card_id === j.id),
      parts: parts.filter((p) => p.job_card_id === j.id),
      labour: labour.filter((l) => l.job_card_id === j.id),
      warranties: warranties.filter((w) => w.job_card_id === j.id),
    })),
    warranties,
    invoices,
  };
}
