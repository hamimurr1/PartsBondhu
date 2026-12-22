# PartsBondhu — Phase 5 Database Schema & Relationships

**Database Engine:** MariaDB / MySQL (InnoDB, `utf8mb4_unicode_ci`)  
**Total Live Tables (Phases 1–5):** 52  
**Enforced Foreign Key Constraints:** 79  
**Latest Migration:** `backend/database/migrations/005_phase5_garage_mechanic.sql`

---

## 1. Phase 5 Normalized Tables

| Table | Purpose | Primary Key | Key Foreign Keys |
| :--- | :--- | :--- | :--- |
| `service_areas` | Normalized cities, zones & coordinates across Bangladesh | `id` (`VARCHAR(64)`) | — |
| `provider_service_categories` | Shared service taxonomy (Periodic, EFI Diagnostics, Brake/Clutch, AC, Breakdown, Hydraulic) | `id` (`VARCHAR(64)`) | `machine_category_id → machine_categories.id` (`ON DELETE SET NULL`) |
| `customer_vehicles` | Saved customer bikes, cars, pickups & tractors reused in Service Booking | `id` (`VARCHAR(64)`) | `user_id → users.id` (`CASCADE`), `machine_category_id → machine_categories.id`, `brand_id → machine_brands.id` |
| `garages` | Workshop profiles owned by `garage_owner` users with geo & `verification_status` (`draft/pending/approved/rejected/suspended`) | `id` (`VARCHAR(64)`) | `owner_user_id → users.id` (`CASCADE`), `service_area_id → service_areas.id`, `verified_by → users.id` |
| `garage_services` | Fixed, starting-from, or quotation service packages per garage | `id` (`VARCHAR(64)`) | `garage_id → garages.id` (`CASCADE`), `category_id → provider_service_categories.id`, `machine_category_id → machine_categories.id` |
| `garage_verification_documents` | Private uploaded Trade License, TIN, Owner NID, Workshop Photos (served via authorized controller only) | `id` (`VARCHAR(64)`) | `garage_id → garages.id` (`CASCADE`), `uploaded_by → users.id` (`CASCADE`), `reviewed_by → users.id` |
| `mechanics` | Individual mechanic profiles with experience, bio, `is_independent`, `is_available`, and `verification_status` | `id` (`VARCHAR(64)`) | `user_id → users.id` (`UNIQUE`, `CASCADE`), `service_area_id → service_areas.id`, `verified_by → users.id` |
| `mechanic_skills` | Mechanic specialties with proficiency (`intermediate/senior/master`) and `fixed/hourly/quotation` rates | `id` (`VARCHAR(64)`) | `mechanic_id → mechanics.id` (`CASCADE`), `category_id → provider_service_categories.id` |
| `mechanic_availability` | Weekly working hours (`day_of_week` 0–6, unique per mechanic+day) | `id` (`BIGINT UNSIGNED`) | `mechanic_id → mechanics.id` (`CASCADE`) |
| `mechanic_verification_documents` | Private uploaded NID / technical certificates for mechanic review | `id` (`VARCHAR(64)`) | `mechanic_id → mechanics.id` (`CASCADE`), `uploaded_by → users.id` (`CASCADE`), `reviewed_by → users.id` |
| `garage_mechanic_memberships` | Authorized roster linking garages & mechanics (`invited`, `active`, `rejected`, `removed`) | `id` (`VARCHAR(64)`) | `garage_id → garages.id` (`CASCADE`), `mechanic_id → mechanics.id` (`CASCADE`), `invited_by_user_id → users.id` |
| `service_bookings` | Complete appointment workflow between `customer` and verified `garage` or `mechanic` | `id` (`VARCHAR(64)`) | `customer_user_id → users.id`, `garage_id → garages.id`, `mechanic_id → mechanics.id`, `assigned_mechanic_id → mechanics.id`, `garage_service_id`, `mechanic_skill_id`, `customer_vehicle_id`, `cancelled_by_user_id` |
| `service_booking_status_history` | Append-only audit trail for every booking transition & reschedule proposal | `id` (`BIGINT UNSIGNED`) | `booking_id → service_bookings.id` (`CASCADE`), `actor_user_id → users.id` (`CASCADE`) |
| `provider_reviews` | Verified customer ratings tied strictly `1:1` to `completed` `service_bookings` | `id` (`BIGINT UNSIGNED`) | `booking_id → service_bookings.id` (`UNIQUE`, `CASCADE`), `customer_user_id`, `garage_id`, `mechanic_id` |

---

## 2. Extended Phase 1–4 Tables

- `users`: `role` expanded to `ENUM('customer','merchant','individual_seller','garage_owner','mechanic','admin','super_admin')`.
- `notifications`: `type` expanded to include `'booking_update'`, `'provider_verification'`, and `'garage_membership'`.
- `complaints`: `category` expanded to include `'garage_service'` and `'mechanic_conduct'`.

## 3. Diagram Artifacts

- Mermaid ER Source: `docs/database-erd-phase5.mmd`
- Vector Diagram Export: `docs/database-erd-phase5.svg`
- High-Resolution Raster Export: `docs/database-erd-phase5.png`
