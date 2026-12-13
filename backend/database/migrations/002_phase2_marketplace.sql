-- PartsBondhu Phase 2 Database Upgrade (MariaDB 10.4+ / MySQL compatible)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Merchant & Individual Seller approval workflow columns
ALTER TABLE merchants
  ADD COLUMN IF NOT EXISTS approval_status ENUM('pending', 'approved', 'rejected', 'suspended') NOT NULL DEFAULT 'approved' AFTER verified,
  ADD COLUMN IF NOT EXISTS commission_rate DECIMAL(5,2) NOT NULL DEFAULT 5.00 AFTER approval_status;

ALTER TABLE individual_sellers
  ADD COLUMN IF NOT EXISTS approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved' AFTER nid_verified,
  ADD COLUMN IF NOT EXISTS phone VARCHAR(32) DEFAULT NULL AFTER area,
  ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT NULL AFTER phone;

-- 2. Products approval & individual seller metadata
ALTER TABLE products
  MODIFY COLUMN status ENUM('active', 'inactive', 'draft', 'archived') NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved' AFTER status,
  ADD COLUMN IF NOT EXISTS listing_type ENUM('merchant', 'individual') NOT NULL DEFAULT 'merchant' AFTER approval_status,
  ADD COLUMN IF NOT EXISTS condition_description VARCHAR(500) DEFAULT NULL AFTER condition_type,
  ADD COLUMN IF NOT EXISTS seller_contact VARCHAR(80) DEFAULT NULL AFTER listing_type,
  ADD COLUMN IF NOT EXISTS seller_location VARCHAR(160) DEFAULT NULL AFTER seller_contact;

-- 3. Orders & Order Items enhancements
ALTER TABLE orders
  MODIFY COLUMN status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS payment_status ENUM('unpaid', 'pending_verification', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'unpaid' AFTER payment_method,
  ADD COLUMN IF NOT EXISTS delivery_method VARCHAR(60) NOT NULL DEFAULT 'courier' AFTER delivery_address,
  ADD COLUMN IF NOT EXISTS shipping_city VARCHAR(80) DEFAULT NULL AFTER delivery_method,
  ADD COLUMN IF NOT EXISTS recipient_name VARCHAR(120) DEFAULT NULL AFTER shipping_city,
  ADD COLUMN IF NOT EXISTS recipient_phone VARCHAR(32) DEFAULT NULL AFTER recipient_name,
  ADD COLUMN IF NOT EXISTS notes VARCHAR(500) DEFAULT NULL AFTER recipient_phone,
  ADD COLUMN IF NOT EXISTS cancelled_reason VARCHAR(255) DEFAULT NULL AFTER notes,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP NULL DEFAULT NULL AFTER cancelled_reason;

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS merchant_id VARCHAR(64) DEFAULT NULL AFTER product_id,
  ADD COLUMN IF NOT EXISTS seller_user_id VARCHAR(64) DEFAULT NULL AFTER merchant_id,
  ADD COLUMN IF NOT EXISTS item_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending' AFTER quantity;

ALTER TABLE order_items
  ADD INDEX IF NOT EXISTS idx_oitem_merchant (merchant_id),
  ADD INDEX IF NOT EXISTS idx_oitem_seller_user (seller_user_id);

-- 4. Verified-Purchaser Reviews + Moderation
ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS order_id VARCHAR(64) DEFAULT NULL AFTER user_id,
  ADD COLUMN IF NOT EXISTS status ENUM('published', 'pending_moderation', 'hidden') NOT NULL DEFAULT 'published' AFTER comment,
  ADD COLUMN IF NOT EXISTS is_verified_purchase TINYINT(1) NOT NULL DEFAULT 1 AFTER status;

ALTER TABLE reviews
  ADD INDEX IF NOT EXISTS idx_rev_product (product_id),
  ADD INDEX IF NOT EXISTS idx_rev_user (user_id);

ALTER TABLE reviews
  DROP INDEX IF EXISTS uq_user_product_review;

ALTER TABLE reviews
  ADD UNIQUE INDEX IF NOT EXISTS uq_order_product_user_review (order_id, product_id, user_id);

-- 5. Seller Offers ownership column
ALTER TABLE seller_offers
  ADD COLUMN IF NOT EXISTS seller_user_id VARCHAR(64) DEFAULT NULL AFTER merchant_id,
  ADD INDEX IF NOT EXISTS idx_offer_seller_user (seller_user_id);

-- 6. Inventory Movements History
CREATE TABLE IF NOT EXISTS inventory_movements (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(64) NOT NULL,
  actor_user_id VARCHAR(64) DEFAULT NULL,
  movement_type ENUM('restock', 'checkout_reserve', 'sale_deduction', 'cancel_restore', 'manual_adjustment') NOT NULL,
  quantity_change INT NOT NULL,
  previous_quantity INT NOT NULL,
  new_quantity INT NOT NULL,
  reference_type VARCHAR(40) DEFAULT NULL,
  reference_id VARCHAR(64) DEFAULT NULL,
  note VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_mov_prod FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_inv_mov_prod_time (product_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Order Status History
CREATE TABLE IF NOT EXISTS order_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL,
  status VARCHAR(40) NOT NULL,
  note VARCHAR(255) DEFAULT NULL,
  actor_user_id VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ord_hist_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_ord_hist_order_time (order_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Payment Transactions (No PINs, OTPs, or secrets stored)
CREATE TABLE IF NOT EXISTS payment_transactions (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  method ENUM('cod', 'bkash', 'nagad', 'online_card') NOT NULL,
  provider_mode ENUM('cod', 'sandbox_demo', 'live') NOT NULL DEFAULT 'sandbox_demo',
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  status ENUM('initiated', 'pending_verification', 'verified', 'failed', 'refunded') NOT NULL DEFAULT 'initiated',
  gateway_ref VARCHAR(120) DEFAULT NULL,
  account_masked VARCHAR(64) DEFAULT NULL,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  metadata_json JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_pay_order (order_id),
  INDEX idx_pay_user (user_id),
  INDEX idx_pay_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Audit Logs for critical state mutations
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id VARCHAR(64) DEFAULT NULL,
  actor_role VARCHAR(40) DEFAULT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(64) DEFAULT NULL,
  ip_address VARCHAR(64) DEFAULT NULL,
  details_json JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_actor (actor_user_id, created_at),
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_action (action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
