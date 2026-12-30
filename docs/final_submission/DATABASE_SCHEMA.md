# PartsBondhu — Actual Database Schema Documentation

- **Database:** `partsbondhu_db` (Local XAMPP MariaDB 10.4.32 snapshot; Railway production MariaDB 10.11.20, `InnoDB`, `utf8mb4`)
- **Total Tables:** `66` *(verified via `information_schema` & `docs/final_submission/database_diagram/SCHEMA_VERIFICATION.md`)*
- **Total Columns:** `782`
- **Total Foreign Key Constraints:** `116`
- **Append-Only Audit Triggers:** `trg_audit_logs_no_update`, `trg_audit_logs_no_delete`

## 1. Migration History (`backend/database/migrations/`)

| Order | File | Purpose |
|---|---|---|
| 1 | `001_initial_schema.sql` | Core users, profiles, merchants, catalog, products, compatibility, inventory, rare requests |
| 2 | `002_phase2_marketplace.sql` | Carts, wishlists, addresses, orders, order items, payments, reviews, inventory movements |
| 3 | `003_phase3_platform.sql` | Notifications, couriers, shipments, banners, complaints, shipping config, admin audit logs |
| 4 | `004_phase4_super_admin.sql` | `super_admin` role, password reset tokens, `database_backups`, `platform_settings` |
| 5 | `005_phase5_garage_mechanic.sql` | `garage_owner`/`mechanic` roles, service areas/categories, vehicles, garages, mechanics, memberships, bookings, provider reviews |
| 6 | `006_phase6_repair_management.sql` | Repair job cards, tasks, parts, labour, estimates, invoices, repair payments, warranties, claims, attachments |
| 7 | `007_category_alignment.sql` | Standardized 10 automotive spare-part categories & taxonomy alignment |
| 8 | `008_first_login_credential_flag.sql` | `must_change_password` flag for enforced Super Admin first-login rotation |
| 9 | `009_immutable_audit_triggers.sql` | MariaDB `BEFORE UPDATE` & `BEFORE DELETE` triggers locking `audit_logs` append-only |
| 10 | `010_repair_provider_roles.sql` | Repair provider role alignment (applied in live DB; row-count table below reflects earlier local snapshot) |

## 2. Complete Table Inventory (Exact Live Row Counts & Keys)

| # | Table | Engine | Exact Rows | Primary Key(s) | Foreign Keys |
|---|---|---|---|---|---|
| 1 | `addresses` | InnoDB | 20 | `id` | `user_id` → `users` |
| 2 | `audit_logs` | InnoDB | 2994 | `id` | — |
| 3 | `banners` | InnoDB | 3 | `id` | — |
| 4 | `carts` | InnoDB | 194 | `id` | `user_id` → `users` |
| 5 | `cart_items` | InnoDB | 1 | `id` | `cart_id` → `carts`, `product_id` → `products` |
| 6 | `complaints` | InnoDB | 26 | `id` | `user_id` → `users` |
| 7 | `courier_partners` | InnoDB | 4 | `id` | — |
| 8 | `customer_vehicles` | InnoDB | 34 | `id` | `brand_id` → `machine_brands`, `machine_category_id` → `machine_categories`, `user_id` → `users` |
| 9 | `database_backups` | InnoDB | 2 | `id` | — |
| 10 | `device_tokens` | InnoDB | 25 | `id` | `user_id` → `users` |
| 11 | `garages` | InnoDB | 14 | `id` | `owner_user_id` → `users`, `service_area_id` → `service_areas`, `verified_by` → `users` |
| 12 | `garage_mechanic_memberships` | InnoDB | 14 | `id` | `garage_id` → `garages`, `invited_by_user_id` → `users`, `mechanic_id` → `mechanics` |
| 13 | `garage_services` | InnoDB | 20 | `id` | `category_id` → `provider_service_categories`, `garage_id` → `garages`, `machine_category_id` → `machine_categories` |
| 14 | `garage_verification_documents` | InnoDB | 1 | `id` | `garage_id` → `garages`, `reviewed_by` → `users`, `uploaded_by` → `users` |
| 15 | `individual_sellers` | InnoDB | 1 | `id` | `user_id` → `users` |
| 16 | `inventory` | InnoDB | 115 | `id` | `product_id` → `products` |
| 17 | `inventory_movements` | InnoDB | 435 | `id` | `product_id` → `products` |
| 18 | `machine_brands` | InnoDB | 25 | `id` | `machine_category_id` → `machine_categories` |
| 19 | `machine_categories` | InnoDB | 6 | `id` | — |
| 20 | `machine_models` | InnoDB | 93 | `id` | `brand_id` → `machine_brands` |
| 21 | `mechanics` | InnoDB | 18 | `id` | `service_area_id` → `service_areas`, `user_id` → `users`, `verified_by` → `users` |
| 22 | `mechanic_availability` | InnoDB | 108 | `id` | `mechanic_id` → `mechanics` |
| 23 | `mechanic_skills` | InnoDB | 23 | `id` | `category_id` → `provider_service_categories`, `mechanic_id` → `mechanics` |
| 24 | `mechanic_verification_documents` | InnoDB | 0 | `id` | `mechanic_id` → `mechanics`, `reviewed_by` → `users`, `uploaded_by` → `users` |
| 25 | `merchants` | InnoDB | 66 | `id` | `user_id` → `users` |
| 26 | `notifications` | InnoDB | 2853 | `id` | `user_id` → `users` |
| 27 | `notification_preferences` | InnoDB | 185 | `user_id` | `user_id` → `users` |
| 28 | `orders` | InnoDB | 138 | `id` | `user_id` → `users` |
| 29 | `order_items` | InnoDB | 138 | `id` | `order_id` → `orders`, `product_id` → `products` |
| 30 | `order_status_history` | InnoDB | 302 | `id` | `order_id` → `orders` |
| 31 | `password_reset_tokens` | InnoDB | 17 | `id` | `user_id` → `users` |
| 32 | `payment_transactions` | InnoDB | 194 | `id` | `order_id` → `orders`, `user_id` → `users` |
| 33 | `platform_settings` | InnoDB | 1 | `id` | — |
| 34 | `products` | InnoDB | 115 | `id` | `brand_id` → `machine_brands`, `machine_category_id` → `machine_categories`, `merchant_id` → `merchants`, `product_category_id` → `product_categories`, `seller_user_id` → `users` |
| 35 | `product_categories` | InnoDB | 13 | `id` | — |
| 36 | `product_compatibility` | InnoDB | 125 | `id` | `product_id` → `products` |
| 37 | `product_images` | InnoDB | 123 | `id` | `product_id` → `products` |
| 38 | `provider_reviews` | InnoDB | 2 | `id` | `booking_id` → `service_bookings`, `customer_user_id` → `users`, `garage_id` → `garages`, `mechanic_id` → `mechanics` |
| 39 | `provider_service_categories` | InnoDB | 7 | `id` | `machine_category_id` → `machine_categories` |
| 40 | `rare_part_requests` | InnoDB | 32 | `id` | `user_id` → `users` |
| 41 | `repair_attachments` | InnoDB | 0 | `id` | `job_card_id` → `repair_job_cards`, `uploaded_by` → `users` |
| 42 | `repair_estimates` | InnoDB | 3 | `id` | `created_by` → `users`, `job_card_id` → `repair_job_cards` |
| 43 | `repair_estimate_items` | InnoDB | 0 | `id` | `estimate_id` → `repair_estimates`, `product_id` → `products` |
| 44 | `repair_invoices` | InnoDB | 2 | `id` | `customer_id` → `users`, `garage_id` → `garages`, `job_card_id` → `repair_job_cards` |
| 45 | `repair_invoice_items` | InnoDB | 1 | `id` | `invoice_id` → `repair_invoices` |
| 46 | `repair_job_cards` | InnoDB | 3 | `id` | `assigned_mechanic_id` → `mechanics`, `booking_id` → `service_bookings`, `customer_id` → `users`, `garage_id` → `garages`, `vehicle_id` → `customer_vehicles` |
| 47 | `repair_job_parts` | InnoDB | 3 | `id` | `job_card_id` → `repair_job_cards`, `marketplace_order_id` → `orders`, `marketplace_order_item_id` → `order_items`, `product_id` → `products`, `warranty_id` → `repair_warranties` |
| 48 | `repair_job_status_history` | InnoDB | 434 | `id` | `changed_by` → `users`, `job_card_id` → `repair_job_cards` |
| 49 | `repair_job_tasks` | InnoDB | 4 | `id` | `assigned_mechanic_id` → `mechanics`, `job_card_id` → `repair_job_cards` |
| 50 | `repair_labour_charges` | InnoDB | 3 | `id` | `job_card_id` → `repair_job_cards`, `mechanic_id` → `mechanics` |
| 51 | `repair_payments` | InnoDB | 1 | `id` | `customer_id` → `users`, `invoice_id` → `repair_invoices`, `recorded_by` → `users` |
| 52 | `repair_warranties` | InnoDB | 2 | `id` | `customer_id` → `users`, `job_card_id` → `repair_job_cards`, `product_id` → `products`, `vehicle_id` → `customer_vehicles` |
| 53 | `repair_warranty_claims` | InnoDB | 0 | `id` | `customer_id` → `users`, `job_card_id` → `repair_job_cards`, `reviewed_by` → `users`, `warranty_id` → `repair_warranties` |
| 54 | `reviews` | InnoDB | 30 | `id` | `product_id` → `products`, `user_id` → `users` |
| 55 | `seller_offers` | InnoDB | 61 | `id` | `merchant_id` → `merchants`, `request_id` → `rare_part_requests` |
| 56 | `service_areas` | InnoDB | 15 | `id` | — |
| 57 | `service_bookings` | InnoDB | 9 | `id` | `assigned_mechanic_id` → `mechanics`, `cancelled_by_user_id` → `users`, `customer_user_id` → `users`, `customer_vehicle_id` → `customer_vehicles`, `garage_id` → `garages`, `garage_service_id` → `garage_services`, `mechanic_id` → `mechanics`, `mechanic_skill_id` → `mechanic_skills` |
| 58 | `service_booking_status_history` | InnoDB | 391 | `id` | `actor_user_id` → `users`, `booking_id` → `service_bookings` |
| 59 | `shipments` | InnoDB | 26 | `id` | `courier_partner_id` → `courier_partners`, `order_id` → `orders` |
| 60 | `shipment_events` | InnoDB | 78 | `id` | `shipment_id` → `shipments` |
| 61 | `shipping_configs` | InnoDB | 1 | `id` | — |
| 62 | `users` | InnoDB | 252 | `id` | — |
| 63 | `user_profiles` | InnoDB | 252 | `id` | `user_id` → `users` |
| 64 | `wishlists` | InnoDB | 194 | `id` | `user_id` → `users` |
| 65 | `wishlist_items` | InnoDB | 2 | `id` | `product_id` → `products`, `wishlist_id` → `wishlists` |

## 3. Immutable Audit Triggers

| Trigger | Table | Timing | Event |
|---|---|---|---|
| `trg_audit_logs_no_update` | `audit_logs` | BEFORE | UPDATE |
| `trg_audit_logs_no_delete` | `audit_logs` | BEFORE | DELETE |

## 4. Storage & Backup Integrity Notes
- Public images are stored under `backend/uploads/` (products, `avatars/`, `providers/`), strictly anchored to `backend/` regardless of `process.cwd()`.
- Private verification documents and repair attachments are stored under `backend/private_uploads/` and streamed only via RBAC-authorized endpoints.
- `createVerifiedDatabaseBackup()` in `backend/src/services/backup.service.js` captures both the verified SHA-256 SQL dump and a companion `<backupId>_files/` snapshot of `backend/uploads/` and `backend/private_uploads/` with `manifest.json`.
- See [DATABASE_ERD.md](DATABASE_ERD.md) for the complete entity relationship diagrams and all 116 foreign keys.
