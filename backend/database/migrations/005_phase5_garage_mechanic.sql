-- PartsBondhu Phase 5: Garage & Mechanic Service Network Schema (MariaDB 10.4+ / MySQL compatible)
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Expand user roles to include garage_owner and mechanic (preserving customer, merchant, individual_seller, admin, super_admin)
ALTER TABLE users
  MODIFY COLUMN role ENUM('customer', 'merchant', 'individual_seller', 'garage_owner', 'mechanic', 'admin', 'super_admin') NOT NULL DEFAULT 'customer';

-- 2. Extend existing notification types & complaint categories to cover service bookings & providers cleanly
-- Preserve Phase 6 enum values so re-running never truncates existing records under non-strict MariaDB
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

-- 3. Service Areas across Bangladesh (shared normalized geo taxonomy for Garages & Mechanics)
CREATE TABLE IF NOT EXISTS service_areas (
  id VARCHAR(64) PRIMARY KEY,
  city VARCHAR(80) NOT NULL,
  area_name VARCHAR(120) NOT NULL,
  zone_label VARCHAR(160) NOT NULL,
  latitude DECIMAL(10,7) DEFAULT NULL,
  longitude DECIMAL(10,7) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_service_area_city_name (city, area_name),
  INDEX idx_service_area_city (city, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Provider Service Categories (shared standardized service classification)
CREATE TABLE IF NOT EXISTS provider_service_categories (
  id VARCHAR(64) PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  name_bn VARCHAR(140) DEFAULT NULL,
  description VARCHAR(255) DEFAULT NULL,
  machine_category_id VARCHAR(64) DEFAULT NULL,
  icon VARCHAR(64) NOT NULL DEFAULT 'Wrench',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_psc_machine FOREIGN KEY (machine_category_id) REFERENCES machine_categories(id) ON DELETE SET NULL,
  INDEX idx_psc_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Saved Customer Vehicles (reused by Customer Dashboard, Service Booking & future Diagnostics)
CREATE TABLE IF NOT EXISTS customer_vehicles (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  machine_category_id VARCHAR(64) DEFAULT NULL,
  brand_id VARCHAR(64) DEFAULT NULL,
  brand_name VARCHAR(100) NOT NULL,
  model_name VARCHAR(120) NOT NULL,
  vehicle_year SMALLINT UNSIGNED DEFAULT NULL,
  registration_no VARCHAR(64) DEFAULT NULL,
  fuel_type ENUM('petrol', 'octane', 'diesel', 'cng', 'hybrid', 'electric', 'other') NOT NULL DEFAULT 'petrol',
  mileage_km INT UNSIGNED DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cv_machine FOREIGN KEY (machine_category_id) REFERENCES machine_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_cv_brand FOREIGN KEY (brand_id) REFERENCES machine_brands(id) ON DELETE SET NULL,
  INDEX idx_cv_user (user_id, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Garages (Workshop / Service Centers owned by garage_owner users)
CREATE TABLE IF NOT EXISTS garages (
  id VARCHAR(64) PRIMARY KEY,
  owner_user_id VARCHAR(64) NOT NULL,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  description TEXT DEFAULT NULL,
  logo_url VARCHAR(500) DEFAULT NULL,
  cover_image_url VARCHAR(500) DEFAULT NULL,
  contact_phone VARCHAR(32) NOT NULL,
  contact_email VARCHAR(191) DEFAULT NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(80) NOT NULL,
  area VARCHAR(120) NOT NULL,
  service_area_id VARCHAR(64) DEFAULT NULL,
  latitude DECIMAL(10,7) DEFAULT NULL,
  longitude DECIMAL(10,7) DEFAULT NULL,
  opening_hours VARCHAR(140) DEFAULT '09:00 AM - 09:00 PM (Sat-Thu)',
  facilities_json JSON DEFAULT NULL,
  supported_categories_json JSON DEFAULT NULL,
  supported_brands_json JSON DEFAULT NULL,
  verification_status ENUM('draft', 'pending', 'approved', 'rejected', 'suspended') NOT NULL DEFAULT 'draft',
  verification_notes VARCHAR(500) DEFAULT NULL,
  verified_by VARCHAR(64) DEFAULT NULL,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  rating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  reviews_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_garage_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_garage_area FOREIGN KEY (service_area_id) REFERENCES service_areas(id) ON DELETE SET NULL,
  CONSTRAINT fk_garage_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_garage_owner (owner_user_id),
  INDEX idx_garage_status (verification_status, is_active),
  INDEX idx_garage_city_area (city, area),
  INDEX idx_garage_geo (latitude, longitude)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Garage Services & Pricing (fixed, starting_from, or quotation-based)
CREATE TABLE IF NOT EXISTS garage_services (
  id VARCHAR(64) PRIMARY KEY,
  garage_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) DEFAULT NULL,
  machine_category_id VARCHAR(64) DEFAULT NULL,
  service_name VARCHAR(180) NOT NULL,
  description VARCHAR(500) DEFAULT NULL,
  pricing_type ENUM('fixed', 'starting_from', 'quotation') NOT NULL DEFAULT 'fixed',
  price DECIMAL(10,2) DEFAULT NULL,
  estimated_duration_mins SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_gs_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE CASCADE,
  CONSTRAINT fk_gs_category FOREIGN KEY (category_id) REFERENCES provider_service_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_gs_machine FOREIGN KEY (machine_category_id) REFERENCES machine_categories(id) ON DELETE SET NULL,
  INDEX idx_gs_garage_avail (garage_id, is_available),
  INDEX idx_gs_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Garage Verification Documents (private to owner & admins)
CREATE TABLE IF NOT EXISTS garage_verification_documents (
  id VARCHAR(64) PRIMARY KEY,
  garage_id VARCHAR(64) NOT NULL,
  uploaded_by VARCHAR(64) NOT NULL,
  doc_type ENUM('trade_license', 'tin_certificate', 'workshop_photo', 'owner_nid', 'other') NOT NULL DEFAULT 'trade_license',
  title VARCHAR(160) NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  file_mime VARCHAR(80) DEFAULT NULL,
  status ENUM('submitted', 'verified', 'rejected') NOT NULL DEFAULT 'submitted',
  review_notes VARCHAR(300) DEFAULT NULL,
  reviewed_by VARCHAR(64) DEFAULT NULL,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_gdoc_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE CASCADE,
  CONSTRAINT fk_gdoc_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gdoc_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_gdoc_garage (garage_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Mechanics (individual technical specialist profiles)
CREATE TABLE IF NOT EXISTS mechanics (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL UNIQUE,
  full_name VARCHAR(140) NOT NULL,
  profile_photo_url VARCHAR(500) DEFAULT NULL,
  headline VARCHAR(180) DEFAULT NULL,
  bio TEXT DEFAULT NULL,
  experience_years TINYINT UNSIGNED NOT NULL DEFAULT 0,
  phone VARCHAR(32) NOT NULL,
  city VARCHAR(80) NOT NULL,
  area VARCHAR(120) NOT NULL,
  service_area_id VARCHAR(64) DEFAULT NULL,
  latitude DECIMAL(10,7) DEFAULT NULL,
  longitude DECIMAL(10,7) DEFAULT NULL,
  supported_categories_json JSON DEFAULT NULL,
  supported_brands_json JSON DEFAULT NULL,
  qualifications_json JSON DEFAULT NULL,
  is_independent TINYINT(1) NOT NULL DEFAULT 1,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  verification_status ENUM('draft', 'pending', 'approved', 'rejected', 'suspended') NOT NULL DEFAULT 'draft',
  verification_notes VARCHAR(500) DEFAULT NULL,
  verified_by VARCHAR(64) DEFAULT NULL,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  rating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  reviews_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mech_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_mech_area FOREIGN KEY (service_area_id) REFERENCES service_areas(id) ON DELETE SET NULL,
  CONSTRAINT fk_mech_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_mech_status_avail (verification_status, is_available, is_independent),
  INDEX idx_mech_city_area (city, area),
  INDEX idx_mech_geo (latitude, longitude)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Mechanic Skills & Specialties
CREATE TABLE IF NOT EXISTS mechanic_skills (
  id VARCHAR(64) PRIMARY KEY,
  mechanic_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) DEFAULT NULL,
  skill_name VARCHAR(160) NOT NULL,
  proficiency_level ENUM('intermediate', 'senior', 'master') NOT NULL DEFAULT 'senior',
  years_experience TINYINT UNSIGNED NOT NULL DEFAULT 1,
  pricing_type ENUM('fixed', 'hourly', 'quotation') NOT NULL DEFAULT 'quotation',
  base_fee DECIMAL(10,2) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ms_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE,
  CONSTRAINT fk_ms_category FOREIGN KEY (category_id) REFERENCES provider_service_categories(id) ON DELETE SET NULL,
  INDEX idx_ms_mechanic (mechanic_id),
  INDEX idx_ms_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Mechanic Weekly Availability Slots
CREATE TABLE IF NOT EXISTS mechanic_availability (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  mechanic_id VARCHAR(64) NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL,
  start_time TIME NOT NULL DEFAULT '09:00:00',
  end_time TIME NOT NULL DEFAULT '20:00:00',
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ma_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE,
  UNIQUE KEY uq_mech_day (mechanic_id, day_of_week)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Mechanic Verification Documents (private to owner & admins)
CREATE TABLE IF NOT EXISTS mechanic_verification_documents (
  id VARCHAR(64) PRIMARY KEY,
  mechanic_id VARCHAR(64) NOT NULL,
  uploaded_by VARCHAR(64) NOT NULL,
  doc_type ENUM('nid', 'technical_certificate', 'workshop_letter', 'other') NOT NULL DEFAULT 'technical_certificate',
  title VARCHAR(160) NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  file_mime VARCHAR(80) DEFAULT NULL,
  status ENUM('submitted', 'verified', 'rejected') NOT NULL DEFAULT 'submitted',
  review_notes VARCHAR(300) DEFAULT NULL,
  reviewed_by VARCHAR(64) DEFAULT NULL,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mdoc_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE,
  CONSTRAINT fk_mdoc_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_mdoc_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_mdoc_mechanic (mechanic_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Garage <-> Mechanic Memberships & Invitation Workflow
CREATE TABLE IF NOT EXISTS garage_mechanic_memberships (
  id VARCHAR(64) PRIMARY KEY,
  garage_id VARCHAR(64) NOT NULL,
  mechanic_id VARCHAR(64) NOT NULL,
  invited_by_user_id VARCHAR(64) NOT NULL,
  role_title VARCHAR(120) NOT NULL DEFAULT 'Service Mechanic',
  status ENUM('invited', 'active', 'rejected', 'removed') NOT NULL DEFAULT 'invited',
  invitation_note VARCHAR(300) DEFAULT NULL,
  responded_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_gmm_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE CASCADE,
  CONSTRAINT fk_gmm_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE,
  CONSTRAINT fk_gmm_inviter FOREIGN KEY (invited_by_user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_garage_mechanic (garage_id, mechanic_id),
  INDEX idx_gmm_mechanic_status (mechanic_id, status),
  INDEX idx_gmm_garage_status (garage_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Service Bookings (Customer -> Garage or Mechanic)
CREATE TABLE IF NOT EXISTS service_bookings (
  id VARCHAR(64) PRIMARY KEY,
  booking_code VARCHAR(40) NOT NULL UNIQUE,
  customer_user_id VARCHAR(64) NOT NULL,
  provider_type ENUM('garage', 'mechanic') NOT NULL,
  garage_id VARCHAR(64) DEFAULT NULL,
  mechanic_id VARCHAR(64) DEFAULT NULL,
  assigned_mechanic_id VARCHAR(64) DEFAULT NULL,
  garage_service_id VARCHAR(64) DEFAULT NULL,
  mechanic_skill_id VARCHAR(64) DEFAULT NULL,
  service_name_snapshot VARCHAR(180) NOT NULL,
  pricing_type_snapshot ENUM('fixed', 'starting_from', 'hourly', 'quotation') NOT NULL DEFAULT 'quotation',
  quoted_price DECIMAL(10,2) DEFAULT NULL,
  customer_vehicle_id VARCHAR(64) DEFAULT NULL,
  vehicle_type VARCHAR(80) NOT NULL,
  vehicle_brand VARCHAR(100) NOT NULL,
  vehicle_model VARCHAR(120) NOT NULL,
  vehicle_year SMALLINT UNSIGNED DEFAULT NULL,
  vehicle_reg_no VARCHAR(64) DEFAULT NULL,
  problem_description TEXT NOT NULL,
  problem_photos_json JSON DEFAULT NULL,
  service_location VARCHAR(255) DEFAULT NULL,
  preferred_date DATE NOT NULL,
  preferred_time_slot VARCHAR(32) NOT NULL,
  proposed_date DATE DEFAULT NULL,
  proposed_time_slot VARCHAR(32) DEFAULT NULL,
  scheduled_date DATE DEFAULT NULL,
  scheduled_time_slot VARCHAR(32) DEFAULT NULL,
  status ENUM(
    'pending',
    'accepted',
    'rejected',
    'reschedule_requested',
    'confirmed',
    'in_progress',
    'completed',
    'cancelled'
  ) NOT NULL DEFAULT 'pending',
  cancellation_reason VARCHAR(255) DEFAULT NULL,
  cancelled_by_user_id VARCHAR(64) DEFAULT NULL,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sb_customer FOREIGN KEY (customer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sb_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE SET NULL,
  CONSTRAINT fk_sb_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE SET NULL,
  CONSTRAINT fk_sb_assigned_mech FOREIGN KEY (assigned_mechanic_id) REFERENCES mechanics(id) ON DELETE SET NULL,
  CONSTRAINT fk_sb_gservice FOREIGN KEY (garage_service_id) REFERENCES garage_services(id) ON DELETE SET NULL,
  CONSTRAINT fk_sb_mskill FOREIGN KEY (mechanic_skill_id) REFERENCES mechanic_skills(id) ON DELETE SET NULL,
  CONSTRAINT fk_sb_cvehicle FOREIGN KEY (customer_vehicle_id) REFERENCES customer_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT fk_sb_cancelled_by FOREIGN KEY (cancelled_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_sb_customer (customer_user_id, status),
  INDEX idx_sb_garage_slot (garage_id, scheduled_date, scheduled_time_slot, status),
  INDEX idx_sb_mech_slot (mechanic_id, scheduled_date, scheduled_time_slot, status),
  INDEX idx_sb_assigned_slot (assigned_mechanic_id, scheduled_date, scheduled_time_slot, status),
  INDEX idx_sb_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Service Booking Status History (audit trail for every state transition)
CREATE TABLE IF NOT EXISTS service_booking_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL,
  from_status VARCHAR(40) DEFAULT NULL,
  to_status VARCHAR(40) NOT NULL,
  actor_user_id VARCHAR(64) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  note VARCHAR(300) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sbh_booking FOREIGN KEY (booking_id) REFERENCES service_bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_sbh_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sbh_booking_time (booking_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Provider Reviews (verified customers who completed a service booking only)
CREATE TABLE IF NOT EXISTS provider_reviews (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE,
  customer_user_id VARCHAR(64) NOT NULL,
  garage_id VARCHAR(64) DEFAULT NULL,
  mechanic_id VARCHAR(64) DEFAULT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT DEFAULT NULL,
  status ENUM('published', 'pending_moderation', 'hidden') NOT NULL DEFAULT 'published',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pr_booking FOREIGN KEY (booking_id) REFERENCES service_bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_customer FOREIGN KEY (customer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_garage FOREIGN KEY (garage_id) REFERENCES garages(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_mechanic FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE,
  INDEX idx_pr_garage (garage_id, status),
  INDEX idx_pr_mechanic (mechanic_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
