-- PartsBondhu Phase 3 Database Upgrade: Admin, Courier Delivery, Notifications, Shop Coordinates
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Add geolocation & trade license metadata to merchants
ALTER TABLE merchants
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,7) DEFAULT NULL AFTER location_label,
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(10,7) DEFAULT NULL AFTER latitude,
  ADD COLUMN IF NOT EXISTS trade_license VARCHAR(100) DEFAULT NULL AFTER badge,
  ADD INDEX IF NOT EXISTS idx_merchants_geo (latitude, longitude);

-- 2. Promotional Banners & Announcements managed by Admin
CREATE TABLE IF NOT EXISTS banners (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  title_bn VARCHAR(220) DEFAULT NULL,
  subtitle VARCHAR(320) DEFAULT NULL,
  badge_text VARCHAR(80) DEFAULT NULL,
  cta_label VARCHAR(80) DEFAULT NULL,
  cta_link VARCHAR(255) DEFAULT '/marketplace',
  image_url VARCHAR(500) DEFAULT NULL,
  placement ENUM('hero', 'marketplace', 'announcement') NOT NULL DEFAULT 'marketplace',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_by VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_banners_active (placement, is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Customer Complaints & Moderation Queue
CREATE TABLE IF NOT EXISTS complaints (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  order_id VARCHAR(64) DEFAULT NULL,
  product_id VARCHAR(64) DEFAULT NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category ENUM('counterfeit', 'damaged', 'delivery_issue', 'seller_conduct', 'payment', 'other') NOT NULL DEFAULT 'other',
  status ENUM('open', 'investigating', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
  admin_notes VARCHAR(500) DEFAULT NULL,
  resolved_by VARCHAR(64) DEFAULT NULL,
  resolved_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_comp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_comp_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Courier Partners & Configurable Shipping Rules
CREATE TABLE IF NOT EXISTS courier_partners (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  code VARCHAR(40) NOT NULL UNIQUE,
  coverage_area VARCHAR(160) NOT NULL,
  provider_type ENUM('manual', 'sandbox_mock', 'live_api') NOT NULL DEFAULT 'sandbox_mock',
  base_fee_dhaka DECIMAL(10,2) NOT NULL DEFAULT 120.00,
  base_fee_outside DECIMAL(10,2) NOT NULL DEFAULT 180.00,
  estimated_days VARCHAR(60) NOT NULL DEFAULT '1-3 Days',
  contact_phone VARCHAR(32) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  config_json JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shipping_configs (
  id VARCHAR(32) PRIMARY KEY,
  dhaka_base_fee DECIMAL(10,2) NOT NULL DEFAULT 120.00,
  outside_dhaka_fee DECIMAL(10,2) NOT NULL DEFAULT 180.00,
  express_bus_fee DECIMAL(10,2) NOT NULL DEFAULT 250.00,
  pickup_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  free_shipping_threshold DECIMAL(12,2) NOT NULL DEFAULT 10000.00,
  updated_by VARCHAR(64) DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Shipments & Delivery Tracking Events
CREATE TABLE IF NOT EXISTS shipments (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL,
  courier_partner_id VARCHAR(64) DEFAULT NULL,
  tracking_number VARCHAR(100) NOT NULL UNIQUE,
  provider_mode ENUM('manual', 'sandbox_mock', 'live_api') NOT NULL DEFAULT 'sandbox_mock',
  status ENUM('pending_assignment', 'assigned', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'failed_delivery', 'returned') NOT NULL DEFAULT 'assigned',
  estimated_delivery_date DATE DEFAULT NULL,
  dispatched_at TIMESTAMP NULL DEFAULT NULL,
  delivered_at TIMESTAMP NULL DEFAULT NULL,
  failure_reason VARCHAR(255) DEFAULT NULL,
  return_status ENUM('none', 'requested', 'in_return', 'returned') NOT NULL DEFAULT 'none',
  recipient_name VARCHAR(120) DEFAULT NULL,
  recipient_city VARCHAR(80) DEFAULT NULL,
  delivery_address VARCHAR(255) DEFAULT NULL,
  notes VARCHAR(500) DEFAULT NULL,
  assigned_by VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ship_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_ship_courier FOREIGN KEY (courier_partner_id) REFERENCES courier_partners(id) ON DELETE SET NULL,
  INDEX idx_ship_order (order_id),
  INDEX idx_ship_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shipment_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  shipment_id VARCHAR(64) NOT NULL,
  status VARCHAR(60) NOT NULL,
  location VARCHAR(160) DEFAULT NULL,
  description VARCHAR(300) NOT NULL,
  actor_user_id VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_shipevt_shipment FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE CASCADE,
  INDEX idx_shipevt_time (shipment_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Notifications, Preferences & Device Push Tokens
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  type ENUM('order_status', 'payment_status', 'merchant_approval', 'rare_offer', 'announcement', 'delivery', 'system') NOT NULL DEFAULT 'system',
  title VARCHAR(180) NOT NULL,
  message VARCHAR(500) NOT NULL,
  link_url VARCHAR(255) DEFAULT NULL,
  reference_type VARCHAR(60) DEFAULT NULL,
  reference_id VARCHAR(64) DEFAULT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at TIMESTAMP NULL DEFAULT NULL,
  channel_status_json JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user_read (user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id VARCHAR(64) PRIMARY KEY,
  in_app_enabled TINYINT(1) NOT NULL DEFAULT 1,
  email_enabled TINYINT(1) NOT NULL DEFAULT 1,
  push_enabled TINYINT(1) NOT NULL DEFAULT 1,
  order_updates TINYINT(1) NOT NULL DEFAULT 1,
  payment_updates TINYINT(1) NOT NULL DEFAULT 1,
  rare_offer_alerts TINYINT(1) NOT NULL DEFAULT 1,
  promotions TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_npref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS device_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  token VARCHAR(255) NOT NULL,
  platform ENUM('web', 'android', 'ios') NOT NULL DEFAULT 'web',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_dtok_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_device_token (token),
  INDEX idx_dtok_user (user_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
