import { pool } from '../config/db.js';

export async function getAdminRepairOverview() {
  const [[jobSummary]] = await pool.query(`
    SELECT
      COUNT(*) AS total_jobs,
      SUM(CASE WHEN repair_status IN ('created','inspection','diagnosis') THEN 1 ELSE 0 END) AS active_intake,
      SUM(CASE WHEN repair_status = 'estimate_pending' THEN 1 ELSE 0 END) AS awaiting_approval,
      SUM(CASE WHEN repair_status IN ('approved','in_progress','quality_check') THEN 1 ELSE 0 END) AS in_workshop,
      SUM(CASE WHEN repair_status IN ('completed','invoiced','closed') THEN 1 ELSE 0 END) AS completed_or_closed,
      SUM(CASE WHEN repair_status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_jobs
    FROM repair_job_cards
  `);

  const [[invoiceSummary]] = await pool.query(`
    SELECT
      COUNT(*) AS total_invoices,
      COALESCE(SUM(total_amount), 0) AS total_billed,
      COALESCE(SUM(amount_paid), 0) AS total_collected,
      COALESCE(SUM(amount_due), 0) AS total_outstanding,
      SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) AS paid_invoices,
      SUM(CASE WHEN payment_status = 'pending_verification' THEN 1 ELSE 0 END) AS pending_verifications
    FROM repair_invoices
  `);

  const [[warrantySummary]] = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM repair_warranties WHERE warranty_status = 'active') AS active_warranties,
      (SELECT COUNT(*) FROM repair_warranty_claims WHERE claim_status IN ('submitted', 'under_review')) AS open_claims,
      (SELECT COUNT(*) FROM repair_warranty_claims) AS total_claims
  `);

  const [topGarages] = await pool.query(`
    SELECT g.id, g.name, g.city,
           COUNT(DISTINCT rjc.id) AS total_jobs,
           COALESCE(SUM(ri.amount_paid), 0) AS revenue_collected
    FROM garages g
    LEFT JOIN repair_job_cards rjc ON rjc.garage_id = g.id
    LEFT JOIN repair_invoices ri ON ri.job_card_id = rjc.id
    GROUP BY g.id, g.name, g.city
    ORDER BY total_jobs DESC, revenue_collected DESC
    LIMIT 6
  `);

  const [recentJobs] = await pool.query(`
    SELECT rjc.id, rjc.job_card_number, rjc.repair_status, rjc.approval_status, rjc.created_at,
           cu.name AS customer_name, g.name AS garage_name, m.full_name AS mechanic_name,
           ri.invoice_number, ri.total_amount, ri.payment_status
    FROM repair_job_cards rjc
    INNER JOIN users cu ON cu.id = rjc.customer_id
    LEFT JOIN garages g ON g.id = rjc.garage_id
    LEFT JOIN mechanics m ON m.id = rjc.assigned_mechanic_id
    LEFT JOIN repair_invoices ri ON ri.job_card_id = rjc.id
    ORDER BY rjc.created_at DESC
    LIMIT 25
  `);

  const [warrantyClaims] = await pool.query(`
    SELECT rwc.*, rw.warranty_type, rw.warranty_description, rjc.job_card_number,
           cu.name AS customer_name, g.name AS garage_name
    FROM repair_warranty_claims rwc
    INNER JOIN repair_warranties rw ON rw.id = rwc.warranty_id
    INNER JOIN repair_job_cards rjc ON rjc.id = rwc.job_card_id
    INNER JOIN users cu ON cu.id = rwc.customer_id
    LEFT JOIN garages g ON g.id = rjc.garage_id
    ORDER BY rwc.created_at DESC
    LIMIT 25
  `);

  return {
    jobSummary,
    invoiceSummary,
    warrantySummary,
    topGarages,
    recentJobs,
    warrantyClaims,
  };
}

export async function getGarageRepairAnalytics(actorUser) {
  const isAdmin = ['admin', 'super_admin'].includes(actorUser?.role);
  const whereClause = isAdmin ? '1 = 1' : 'g.owner_user_id = ?';
  const params = isAdmin ? [] : [actorUser.id];

  const [[stats]] = await pool.query(
    `SELECT
       COUNT(DISTINCT rjc.id) AS total_jobs,
       SUM(CASE WHEN rjc.repair_status IN ('created','inspection','diagnosis','estimate_pending') THEN 1 ELSE 0 END) AS pending_intake,
       SUM(CASE WHEN rjc.repair_status IN ('approved','in_progress','quality_check') THEN 1 ELSE 0 END) AS active_repairs,
       SUM(CASE WHEN rjc.repair_status IN ('completed','invoiced','closed') THEN 1 ELSE 0 END) AS finished_repairs,
       COALESCE(SUM(ri.total_amount), 0) AS total_invoiced,
       COALESCE(SUM(ri.amount_paid), 0) AS revenue_collected,
       COALESCE(SUM(ri.amount_due), 0) AS outstanding_balance
     FROM garages g
     LEFT JOIN repair_job_cards rjc ON rjc.garage_id = g.id
     LEFT JOIN repair_invoices ri ON ri.job_card_id = rjc.id
     WHERE ${whereClause}`,
    params
  );

  const [[claimStats]] = await pool.query(
    `SELECT COUNT(DISTINCT rwc.id) AS open_claims
     FROM repair_warranty_claims rwc
     INNER JOIN repair_job_cards rjc ON rjc.id = rwc.job_card_id
     INNER JOIN garages g ON g.id = rjc.garage_id
     WHERE ${whereClause} AND rwc.claim_status IN ('submitted', 'under_review')`,
    params
  );

  return { ...stats, open_claims: Number(claimStats?.open_claims || 0) };
}
