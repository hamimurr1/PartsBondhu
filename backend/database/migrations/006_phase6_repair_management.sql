-- PartsBondhu Phase 6: Repair Management, Digital Job Cards, Invoicing, Warranties & Vehicle History
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Extend notification types & complaint categories cleanly for Phase 6 repair & billing flows
ALTER TABLE notifications
  MODIFY COLUMN type ENUM(
    'order_status',
    'payment_status',
    'merchant_approval',
    'rare_offer',
    'announcement',
    'delivery',
    'booking_update',
    'provider_verification',
    'garage_membership',
    'repair_update',
    'estimate_approval',
    'invoice_payment',
    'warranty_update',
    'system'
  ) NOT NULL DEFAULT 'system';

ALTER TABLE complaints
  MODIFY COLUMN category ENUM(
    'counterfeit',
    'damaged',
    'delivery_issue',
    'seller_conduct',
    'payment',
    'garage_service',
    'mechanic_conduct',
    'repair_job',
    'invoice_billing',
    'warranty_dispute',
    'other'
  ) NOT NULL DEFAULT 'other';

-- 2. Digital Repair Job Cards (1:1 per accepted/confirmed service_booking; historical records preserved via ON DELETE RESTRICT)
CREATE TABLE IF NOT EXISTS repair_job_cards (
  id VARCHAR(64) PRIMARY KEY,
  job_card_number VARCHAR(40) NOT NULL UNIQUE,
  booking_id VARCHAR(64) NOT NULL UNIQUE,
  customer_id VARCHAR(64) NOT NULL,
  vehicle_id VARCHAR(64) DEFAULT NULL,
  garage_id VARCHAR(64) DEFAULT NULL,
  assigned_mechanic_id VARCHAR(64) DEFAULT NULL,
  diagnosis TEXT DEFAULT NULL,
  customer_reported_problem TEXT NOT NULL,
  inspection_notes TEXT DEFAULT NULL,
  inspection_checklist_json JSON DEFAULT NULL,
  repair_recommendations TEXT DEFAULT NULL,
  diagnostic_fee_authorized TINYINT(1) NOT NULL DEFAULT 0,
  estimated_start_date DATETIME DEFAULT NULL,
  estimated_completion_date DATETIME DEFAULT NULL,
  actual_start_date DATETIME DEFAULT NULL,
  actual_completion_date DATETIME DEFAULT NULL,
  repair_status ENUM(
    'created',
    'inspection',
    'diagnosis',
    'estimate_pending',
    'approved',
    'in_progress',
    'quality_check',
    'completed',
    'invoiced',
    'closed',
    'cancelled'
  ) NOT NULL DEFAULT 'created',
  approval_status ENUM('not_requested', 'pending', 'approved', 'rejected', 'clarification_requested') NOT NULL DEFAULT 'not_requested',
  cancellation_reason VARCHAR(300) DEFAULT NULL,
  closed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rjc_booking FOREIGN KEY (booking_id) REFERENCES service_bookings(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rjc_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rjc_vehicle FOREIGN KEY (vehicle_id) REFERENCES customer_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT fk_rjc_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rjc_mechanic FOREIGN KEY (assigned_mechanic_id) REFERENCES mechanics(id) ON DELETE SET NULL,
  INDEX idx_rjc_customer_status (customer_id, repair_status),
  INDEX idx_rjc_garage_status (garage_id, repair_status),
  INDEX idx_rjc_mechanic_status (assigned_mechanic_id, repair_status),
  INDEX idx_rjc_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Granular Repair Job Tasks
CREATE TABLE IF NOT EXISTS repair_job_tasks (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  task_title VARCHAR(180) NOT NULL,
  task_description VARCHAR(500) DEFAULT NULL,
  assigned_mechanic_id VARCHAR(64) DEFAULT NULL,
  task_status ENUM('pending', 'in_progress', 'completed', 'blocked', 'cancelled') NOT NULL DEFAULT 'pending',
  task_notes VARCHAR(500) DEFAULT NULL,
  started_at DATETIME DEFAULT NULL,
  completed_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rjt_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE CASCADE,
  CONSTRAINT fk_rjt_mechanic FOREIGN KEY (assigned_mechanic_id) REFERENCES mechanics(id) ON DELETE SET NULL,
  INDEX idx_rjt_job_status (job_card_id, task_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Repair & Spare Parts Warranties (created before repair_job_parts so warranty_id has an enforced FK)
CREATE TABLE IF NOT EXISTS repair_warranties (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  vehicle_id VARCHAR(64) DEFAULT NULL,
  product_id VARCHAR(64) DEFAULT NULL,
  warranty_type ENUM('spare_part', 'repair_service', 'combined') NOT NULL DEFAULT 'repair_service',
  warranty_description VARCHAR(400) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  warranty_status ENUM('active', 'expired', 'claimed', 'voided') NOT NULL DEFAULT 'active',
  terms TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rw_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rw_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rw_vehicle FOREIGN KEY (vehicle_id) REFERENCES customer_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT fk_rw_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  INDEX idx_rw_customer_status (customer_id, warranty_status, end_date),
  INDEX idx_rw_job (job_card_id),
  INDEX idx_rw_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Repair Warranty Claim Requests & Resolution History
CREATE TABLE IF NOT EXISTS repair_warranty_claims (
  id VARCHAR(64) PRIMARY KEY,
  warranty_id VARCHAR(64) NOT NULL,
  job_card_id VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  issue_description TEXT NOT NULL,
  claim_status ENUM('submitted', 'under_review', 'approved', 'rejected', 'resolved') NOT NULL DEFAULT 'submitted',
  resolution_notes VARCHAR(500) DEFAULT NULL,
  reviewed_by VARCHAR(64) DEFAULT NULL,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rwc_warranty FOREIGN KEY (warranty_id) REFERENCES repair_warranties(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rwc_job FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rwc_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rwc_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_rwc_warranty_status (warranty_id, claim_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Parts Assigned / Ordered for a Repair Job (reusing products & order_items without duplicating stock deduction)
CREATE TABLE IF NOT EXISTS repair_job_parts (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  product_id VARCHAR(64) DEFAULT NULL,
  part_name VARCHAR(220) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  source_type ENUM('partsbondhu_marketplace', 'external_supplier', 'customer_supplied') NOT NULL DEFAULT 'partsbondhu_marketplace',
  arrival_status ENUM('estimated', 'order_requested', 'ordered', 'arrived', 'installed') NOT NULL DEFAULT 'estimated',
  marketplace_order_id VARCHAR(64) DEFAULT NULL,
  marketplace_order_item_id INT UNSIGNED DEFAULT NULL,
  warranty_id VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rjp_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE CASCADE,
  CONSTRAINT fk_rjp_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  CONSTRAINT fk_rjp_order FOREIGN KEY (marketplace_order_id) REFERENCES orders(id) ON DELETE SET NULL,
  CONSTRAINT fk_rjp_order_item FOREIGN KEY (marketplace_order_item_id) REFERENCES order_items(id) ON DELETE SET NULL,
  CONSTRAINT fk_rjp_warranty FOREIGN KEY (warranty_id) REFERENCES repair_warranties(id) ON DELETE SET NULL,
  INDEX idx_rjp_job (job_card_id),
  INDEX idx_rjp_order_item (marketplace_order_item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Labour & Diagnostic Charges
CREATE TABLE IF NOT EXISTS repair_labour_charges (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  mechanic_id VARCHAR(64) DEFAULT NULL,
  labour_description VARCHAR(240) NOT NULL,
  hours DECIMAL(6,2) NOT NULL DEFAULT 1.00,
  rate DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rlc_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE CASCADE,
  CONSTRAINT fk_rlc_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE SET NULL,
  INDEX idx_rlc_job (job_card_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Repair Estimates & Customer Approval Revisions
CREATE TABLE IF NOT EXISTS repair_estimates (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  estimate_number VARCHAR(40) NOT NULL UNIQUE,
  revision_number SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  parts_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  labour_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  additional_charges DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tax DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  grand_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  notes VARCHAR(500) DEFAULT NULL,
  approval_status ENUM('draft', 'pending_approval', 'approved', 'rejected', 'clarification_requested', 'superseded') NOT NULL DEFAULT 'draft',
  customer_response_note VARCHAR(500) DEFAULT NULL,
  customer_approved_at TIMESTAMP NULL DEFAULT NULL,
  created_by VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_re_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE RESTRICT,
  CONSTRAINT fk_re_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_re_job_rev (job_card_id, revision_number),
  INDEX idx_re_approval (approval_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS repair_estimate_items (
  id VARCHAR(64) PRIMARY KEY,
  estimate_id VARCHAR(64) NOT NULL,
  item_type ENUM('part', 'labour', 'diagnostic', 'additional_fee') NOT NULL DEFAULT 'part',
  description VARCHAR(240) NOT NULL,
  quantity DECIMAL(8,2) NOT NULL DEFAULT 1.00,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  product_id VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rei_estimate FOREIGN KEY (estimate_id) REFERENCES repair_estimates(id) ON DELETE CASCADE,
  CONSTRAINT fk_rei_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  INDEX idx_rei_estimate (estimate_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Final Digital Repair Invoices & Line Items (preserved for auditability via ON DELETE RESTRICT)
CREATE TABLE IF NOT EXISTS repair_invoices (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL UNIQUE,
  invoice_number VARCHAR(40) NOT NULL UNIQUE,
  customer_id VARCHAR(64) NOT NULL,
  garage_id VARCHAR(64) DEFAULT NULL,
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tax DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  amount_due DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  payment_status ENUM('unpaid', 'pending_verification', 'partial', 'paid', 'refunded') NOT NULL DEFAULT 'unpaid',
  invoice_status ENUM('draft', 'issued', 'partially_paid', 'paid', 'void') NOT NULL DEFAULT 'issued',
  notes VARCHAR(500) DEFAULT NULL,
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_date DATE DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ri_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ri_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ri_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE RESTRICT,
  INDEX idx_ri_customer_status (customer_id, payment_status),
  INDEX idx_ri_garage_status (garage_id, invoice_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS repair_invoice_items (
  id VARCHAR(64) PRIMARY KEY,
  invoice_id VARCHAR(64) NOT NULL,
  item_type ENUM('part', 'labour', 'diagnostic', 'additional_fee', 'discount', 'tax') NOT NULL DEFAULT 'part',
  description VARCHAR(240) NOT NULL,
  quantity DECIMAL(8,2) NOT NULL DEFAULT 1.00,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  reference_id VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rii_invoice FOREIGN KEY (invoice_id) REFERENCES repair_invoices(id) ON DELETE CASCADE,
  INDEX idx_rii_invoice (invoice_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Repair Invoice Payments (prevents duplicate references & stores zero PIN/OTP/CVV secrets)
CREATE TABLE IF NOT EXISTS repair_payments (
  id VARCHAR(64) PRIMARY KEY,
  invoice_id VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_method ENUM('cash', 'cod', 'bkash', 'nagad', 'online_card', 'bank_transfer') NOT NULL DEFAULT 'cash',
  provider_mode ENUM('cash_counter', 'cod', 'sandbox_demo', 'live') NOT NULL DEFAULT 'cash_counter',
  transaction_reference VARCHAR(120) NOT NULL UNIQUE,
  account_masked VARCHAR(64) DEFAULT NULL,
  payment_status ENUM('initiated', 'pending_verification', 'verified', 'failed', 'refunded') NOT NULL DEFAULT 'verified',
  recorded_by VARCHAR(64) DEFAULT NULL,
  paid_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rp_invoice FOREIGN KEY (invoice_id) REFERENCES repair_invoices(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rp_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_rp_recorder FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_rp_invoice_status (invoice_id, payment_status),
  INDEX idx_rp_customer (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Repair Job Status History
CREATE TABLE IF NOT EXISTS repair_job_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  old_status VARCHAR(40) DEFAULT NULL,
  new_status VARCHAR(40) NOT NULL,
  changed_by VARCHAR(64) NOT NULL,
  note VARCHAR(360) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rjsh_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE CASCADE,
  CONSTRAINT fk_rjsh_actor FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_rjsh_job_time (job_card_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Before/After Repair & Inspection Attachments (stored privately & streamed only to authorized actors)
CREATE TABLE IF NOT EXISTS repair_attachments (
  id VARCHAR(64) PRIMARY KEY,
  job_card_id VARCHAR(64) NOT NULL,
  uploaded_by VARCHAR(64) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_type ENUM('before_repair', 'inspection', 'after_repair', 'diagnostic_report', 'other') NOT NULL DEFAULT 'inspection',
  file_mime VARCHAR(80) DEFAULT NULL,
  description VARCHAR(300) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ra_job_card FOREIGN KEY (job_card_id) REFERENCES repair_job_cards(id) ON DELETE CASCADE,
  CONSTRAINT fk_ra_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_ra_job_type (job_card_id, file_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
