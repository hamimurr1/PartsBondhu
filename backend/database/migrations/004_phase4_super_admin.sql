-- PartsBondhu Phase 4 Database Upgrade: Super Admin, Security Lifecycle, Backups & Platform Settings
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Expand user roles to include super_admin + security audit timestamps + normalized phone lookup
-- Preserve garage_owner & mechanic values so re-running never truncates existing accounts under non-strict MariaDB
ALTER TABLE users
  MODIFY COLUMN role ENUM('customer', 'merchant', 'individual_seller', 'garage_owner', 'mechanic', 'admin', 'super_admin') NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS normalized_phone VARCHAR(32) DEFAULT NULL AFTER phone,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP NULL DEFAULT NULL AFTER is_active,
  ADD COLUMN IF NOT EXISTS suspended_reason VARCHAR(255) DEFAULT NULL AFTER last_login_at,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMP NULL DEFAULT NULL AFTER suspended_reason,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP NULL DEFAULT NULL AFTER suspended_at,
  ADD INDEX IF NOT EXISTS idx_users_norm_phone (normalized_phone),
  ADD INDEX IF NOT EXISTS idx_users_active_role (is_active, role);

-- Backfill normalized_phone safely for existing accounts (digits only for unambiguous phone lookup)
UPDATE users
SET normalized_phone = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')
WHERE phone IS NOT NULL AND TRIM(phone) != '' AND normalized_phone IS NULL;

-- 2. Single-use Password Reset Tokens (stored strictly as SHA-256 hash)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL DEFAULT NULL,
  requested_ip VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_prt_user_exp (user_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Super Admin Platform Settings
CREATE TABLE IF NOT EXISTS platform_settings (
  id VARCHAR(32) PRIMARY KEY,
  platform_name VARCHAR(120) NOT NULL DEFAULT 'PartsBondhu',
  maintenance_mode TINYINT(1) NOT NULL DEFAULT 0,
  maintenance_message VARCHAR(300) DEFAULT 'Scheduled system maintenance in progress. Please check back shortly.',
  commission_rate DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  allow_merchant_registration TINYINT(1) NOT NULL DEFAULT 1,
  allow_seller_registration TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(64) DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Server-Side Database Backups Registry
CREATE TABLE IF NOT EXISTS database_backups (
  id VARCHAR(64) PRIMARY KEY,
  filename VARCHAR(180) NOT NULL,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  checksum_sha256 VARCHAR(64) NOT NULL,
  table_count INT UNSIGNED NOT NULL DEFAULT 0,
  total_rows BIGINT UNSIGNED NOT NULL DEFAULT 0,
  backup_method VARCHAR(60) NOT NULL DEFAULT 'mysqldump',
  status ENUM('completed', 'verified', 'failed', 'restored') NOT NULL DEFAULT 'verified',
  verified_at TIMESTAMP NULL DEFAULT NULL,
  created_by VARCHAR(64) DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_backups_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
