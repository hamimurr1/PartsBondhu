-- PartsBondhu First-Login Temporary Password Change Enforcement
SET NAMES utf8mb4;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER password_changed_at;
