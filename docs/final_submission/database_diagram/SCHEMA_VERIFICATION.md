# PartsBondhu — Live Database Schema Verification Report

**Database:** `partsbondhu_db`  
**Server:** MariaDB `10.4.32-MariaDB` (`mariadb.org binary distribution`) on `Nilim:3306`  
**Captured At:** `2026-12-26T14:00:44.000Z` (read-only extraction directly from `information_schema`)  
**Modification Guarantee:** Zero database modifications, zero application source-code changes, zero invented or omitted schema objects.

---

## 1. Exact Schema Totals

| Metric | Live `information_schema` Count |
| --- | ---: |
| Base Tables | **66** |
| Columns | **782** |
| Primary Key Constraints | **66** |
| Foreign Key Constraints | **116** |
| Foreign Key Columns | **116** |
| Unique Indexes (non-PK) | **30** (39 unique key columns) |
| Regular Indexes | **137** |
| Total `STATISTICS` Entries | **300** |
| Active Triggers | **2** |

---

## 2. Generated Deliverables (`docs/final_submission/database_diagram/`)

| File | Size | Description |
| --- | ---: | --- |
| `partsbondhu_actual_erd.svg` | 769.7 KB | Complete vector ERD wall chart (6560×3398 px, zoomable without loss) |
| `partsbondhu_actual_erd.png` | 3365.5 KB | High-resolution raster PNG export (6560×3398 px) |
| `partsbondhu_actual_erd.pdf` | 9045.8 KB | Single-page print-ready PDF export (6560×3398 px) |
| `partsbondhu_actual_erd.mmd` | 72.7 KB | Mermaid `erDiagram` source containing all 66 tables, 782 columns, and 116 FKs |
| `partsbondhu_schema_inventory.csv` | 192.4 KB | Flat RFC-4180 CSV inventory of all 782 columns, types, keys, and indexes |
| `SCHEMA_VERIFICATION.md` | — | This programmatic verification report and full schema inventory |

---

## 3. Programmatic Verification Results (Against Live `information_schema`)

Every generated structured artifact (`.svg`, `.mmd`, and `.csv`) was parsed and compared field-by-field against live `information_schema` metadata.

| Artifact | Tables Missing / Extra | Columns Missing / Extra | PKs Missing / Extra | FKs Missing / Extra | UKs Missing / Extra | Relationships Missing / Extra | Data Type Mismatches | Nullability Mismatches | Status |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `partsbondhu_actual_erd.svg` | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 | 0 | **PASS** |
| `partsbondhu_actual_erd.mmd` | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | — *(inline UK flags)* | 0 / 0 | 0 | — | **PASS** |
| `partsbondhu_schema_inventory.csv` | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 | — | **PASS** |

- **Total verification errors:** **0**
- **Note on Mermaid attribute tokens:** Mermaid `erDiagram` syntax disallows spaces/commas/quotes inside type tokens; the sanitized token is used for valid Mermaid parsing while the **exact raw MariaDB `COLUMN_TYPE`** (including full `enum(...)`, length, and `unsigned`) is preserved verbatim in each attribute's quoted comment string and verified against `information_schema.COLUMNS`.
- **Note on relationship cardinalities:** Cardinalities are derived strictly from database constraints (nullable vs `NOT NULL` FK column, and whether an exact `PRIMARY` or `UNIQUE` index covers the FK column set). No application-assumed relationships were added.

---

## 4. Active Database Triggers

| Trigger Name | Table | Timing | Event |
| --- | --- | --- | --- |
| `trg_audit_logs_no_delete` | `audit_logs` | BEFORE | DELETE |
| `trg_audit_logs_no_update` | `audit_logs` | BEFORE | UPDATE |

---

## 5. Complete Table Inventory (66 / 66 Tables)

| # | Table Name | Engine | Columns | Exact Rows | Primary Key | FK Count | Unique Indexes (non-PK) | Regular Indexes |
| ---: | --- | --- | ---: | ---: | --- | ---: | --- | ---: |
| 1 | `addresses` | InnoDB | 10 | 31 | `id` | 1 | — | 1 |
| 2 | `audit_logs` | InnoDB | 9 | 3839 | `id` | 0 | — | 3 |
| 3 | `banners` | InnoDB | 14 | 3 | `id` | 0 | — | 1 |
| 4 | `carts` | InnoDB | 4 | 236 | `id` | 1 | `user_id(user_id)` | 0 |
| 5 | `cart_items` | InnoDB | 6 | 1 | `id` | 2 | `uq_cart_product(cart_id, product_id)` | 1 |
| 6 | `complaints` | InnoDB | 13 | 31 | `id` | 1 | — | 2 |
| 7 | `courier_partners` | InnoDB | 13 | 4 | `id` | 0 | `code(code)` | 0 |
| 8 | `customer_vehicles` | InnoDB | 14 | 40 | `id` | 3 | — | 3 |
| 9 | `database_backups` | InnoDB | 12 | 3 | `id` | 0 | — | 1 |
| 10 | `device_tokens` | InnoDB | 7 | 30 | `id` | 1 | `uq_device_token(token)` | 1 |
| 11 | `garages` | InnoDB | 28 | 18 | `id` | 3 | `slug(slug)` | 6 |
| 12 | `garage_mechanic_memberships` | InnoDB | 10 | 14 | `id` | 3 | `uq_garage_mechanic(garage_id, mechanic_id)` | 3 |
| 13 | `garage_services` | InnoDB | 12 | 20 | `id` | 3 | — | 3 |
| 14 | `garage_verification_documents` | InnoDB | 13 | 1 | `id` | 3 | — | 3 |
| 15 | `individual_sellers` | InnoDB | 13 | 1 | `id` | 1 | `user_id(user_id)` | 0 |
| 16 | `inventory` | InnoDB | 9 | 130 | `id` | 1 | `product_id(product_id)`, `uq_inv_sku(sku)` | 1 |
| 17 | `inventory_movements` | InnoDB | 11 | 520 | `id` | 1 | — | 1 |
| 18 | `machine_brands` | InnoDB | 7 | 25 | `id` | 1 | `uq_brand_machine_slug(machine_category_id, slug)` | 1 |
| 19 | `machine_categories` | InnoDB | 9 | 6 | `id` | 0 | — | 0 |
| 20 | `machine_models` | InnoDB | 8 | 93 | `id` | 1 | `uq_brand_model_slug(brand_id, slug)` | 1 |
| 21 | `mechanics` | InnoDB | 26 | 18 | `id` | 3 | `user_id(user_id)` | 5 |
| 22 | `mechanic_availability` | InnoDB | 8 | 108 | `id` | 1 | `uq_mech_day(mechanic_id, day_of_week)` | 0 |
| 23 | `mechanic_skills` | InnoDB | 10 | 23 | `id` | 2 | — | 2 |
| 24 | `mechanic_verification_documents` | InnoDB | 13 | 0 | `id` | 3 | — | 3 |
| 25 | `merchants` | InnoDB | 25 | 76 | `id` | 1 | — | 4 |
| 26 | `notifications` | InnoDB | 12 | 3901 | `id` | 1 | — | 1 |
| 27 | `notification_preferences` | InnoDB | 9 | 236 | `user_id` | 1 | — | 0 |
| 28 | `orders` | InnoDB | 19 | 163 | `id` | 1 | — | 2 |
| 29 | `order_items` | InnoDB | 12 | 163 | `id` | 2 | — | 4 |
| 30 | `order_status_history` | InnoDB | 6 | 357 | `id` | 1 | — | 1 |
| 31 | `password_reset_tokens` | InnoDB | 7 | 22 | `id` | 1 | `token_hash(token_hash)` | 1 |
| 32 | `payment_transactions` | InnoDB | 14 | 229 | `id` | 2 | — | 3 |
| 33 | `platform_settings` | InnoDB | 9 | 1 | `id` | 0 | — | 0 |
| 34 | `products` | InnoDB | 27 | 130 | `id` | 5 | — | 8 |
| 35 | `product_categories` | InnoDB | 7 | 13 | `id` | 0 | — | 0 |
| 36 | `product_compatibility` | InnoDB | 10 | 140 | `id` | 1 | — | 2 |
| 37 | `product_images` | InnoDB | 7 | 138 | `id` | 1 | — | 1 |
| 38 | `provider_reviews` | InnoDB | 10 | 2 | `id` | 4 | `booking_id(booking_id)` | 3 |
| 39 | `provider_service_categories` | InnoDB | 10 | 7 | `id` | 1 | `slug(slug)` | 2 |
| 40 | `rare_part_requests` | InnoDB | 15 | 37 | `id` | 1 | — | 2 |
| 41 | `repair_attachments` | InnoDB | 8 | 0 | `id` | 2 | — | 2 |
| 42 | `repair_estimates` | InnoDB | 17 | 3 | `id` | 2 | `estimate_number(estimate_number)` | 3 |
| 43 | `repair_estimate_items` | InnoDB | 9 | 0 | `id` | 2 | — | 2 |
| 44 | `repair_invoices` | InnoDB | 18 | 2 | `id` | 3 | `invoice_number(invoice_number)`, `job_card_id(job_card_id)` | 2 |
| 45 | `repair_invoice_items` | InnoDB | 9 | 1 | `id` | 1 | — | 1 |
| 46 | `repair_job_cards` | InnoDB | 23 | 4 | `id` | 5 | `booking_id(booking_id)`, `job_card_number(job_card_number)` | 4 |
| 47 | `repair_job_parts` | InnoDB | 14 | 3 | `id` | 5 | — | 5 |
| 48 | `repair_job_status_history` | InnoDB | 7 | 555 | `id` | 2 | — | 2 |
| 49 | `repair_job_tasks` | InnoDB | 11 | 4 | `id` | 2 | — | 2 |
| 50 | `repair_labour_charges` | InnoDB | 9 | 3 | `id` | 2 | — | 2 |
| 51 | `repair_payments` | InnoDB | 13 | 1 | `id` | 3 | `transaction_reference(transaction_reference)` | 3 |
| 52 | `repair_warranties` | InnoDB | 13 | 2 | `id` | 4 | — | 4 |
| 53 | `repair_warranty_claims` | InnoDB | 11 | 0 | `id` | 4 | — | 4 |
| 54 | `reviews` | InnoDB | 10 | 35 | `id` | 2 | `uq_order_product_user_review(order_id, product_id, user_id)` | 2 |
| 55 | `schema_migrations` | InnoDB | 2 | 10 | `filename` | 0 | — | 0 |
| 56 | `seller_offers` | InnoDB | 12 | 71 | `id` | 2 | — | 3 |
| 57 | `service_areas` | InnoDB | 9 | 15 | `id` | 0 | `uq_service_area_city_name(city, area_name)` | 1 |
| 58 | `service_bookings` | InnoDB | 33 | 10 | `id` | 8 | `booking_code(booking_code)` | 9 |
| 59 | `service_booking_status_history` | InnoDB | 8 | 484 | `id` | 2 | — | 2 |
| 60 | `shipments` | InnoDB | 18 | 31 | `id` | 2 | `tracking_number(tracking_number)` | 3 |
| 61 | `shipment_events` | InnoDB | 7 | 93 | `id` | 1 | — | 1 |
| 62 | `shipping_configs` | InnoDB | 8 | 1 | `id` | 0 | — | 0 |
| 63 | `users` | InnoDB | 18 | 303 | `id` | 0 | `email(email)` | 3 |
| 64 | `user_profiles` | InnoDB | 8 | 303 | `id` | 1 | `user_id(user_id)` | 0 |
| 65 | `wishlists` | InnoDB | 4 | 236 | `id` | 1 | `user_id(user_id)` | 0 |
| 66 | `wishlist_items` | InnoDB | 5 | 2 | `id` | 2 | `uq_wish_product(wishlist_id, product_id)` | 1 |

---

## 6. Complete Foreign Key Relationship Inventory (116 / 116 Constraints)

| # | Constraint Name | Child Table (Columns) | Parent Table (Columns) | Schema Cardinality | ON UPDATE | ON DELETE |
| ---: | --- | --- | --- | :---: | --- | --- |
| 1 | `fk_addr_user` | `addresses(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 2 | `fk_citem_cart` | `cart_items(cart_id)` | `carts(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 3 | `fk_citem_product` | `cart_items(product_id)` | `products(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 4 | `fk_cart_user` | `carts(user_id)` | `users(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 5 | `fk_comp_user` | `complaints(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 6 | `fk_cv_brand` | `customer_vehicles(brand_id)` | `machine_brands(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 7 | `fk_cv_machine` | `customer_vehicles(machine_category_id)` | `machine_categories(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 8 | `fk_cv_user` | `customer_vehicles(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 9 | `fk_dtok_user` | `device_tokens(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 10 | `fk_gmm_garage` | `garage_mechanic_memberships(garage_id)` | `garages(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 11 | `fk_gmm_inviter` | `garage_mechanic_memberships(invited_by_user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 12 | `fk_gmm_mechanic` | `garage_mechanic_memberships(mechanic_id)` | `mechanics(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 13 | `fk_gs_category` | `garage_services(category_id)` | `provider_service_categories(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 14 | `fk_gs_garage` | `garage_services(garage_id)` | `garages(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 15 | `fk_gs_machine` | `garage_services(machine_category_id)` | `machine_categories(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 16 | `fk_gdoc_garage` | `garage_verification_documents(garage_id)` | `garages(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 17 | `fk_gdoc_reviewer` | `garage_verification_documents(reviewed_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 18 | `fk_gdoc_uploader` | `garage_verification_documents(uploaded_by)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 19 | `fk_garage_area` | `garages(service_area_id)` | `service_areas(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 20 | `fk_garage_owner` | `garages(owner_user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 21 | `fk_garage_verifier` | `garages(verified_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 22 | `fk_ind_seller_user` | `individual_sellers(user_id)` | `users(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 23 | `fk_inv_product` | `inventory(product_id)` | `products(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 24 | `fk_inv_mov_prod` | `inventory_movements(product_id)` | `products(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 25 | `fk_brand_machine` | `machine_brands(machine_category_id)` | `machine_categories(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 26 | `fk_model_brand` | `machine_models(brand_id)` | `machine_brands(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 27 | `fk_ma_mechanic` | `mechanic_availability(mechanic_id)` | `mechanics(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 28 | `fk_ms_category` | `mechanic_skills(category_id)` | `provider_service_categories(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 29 | `fk_ms_mechanic` | `mechanic_skills(mechanic_id)` | `mechanics(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 30 | `fk_mdoc_mechanic` | `mechanic_verification_documents(mechanic_id)` | `mechanics(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 31 | `fk_mdoc_reviewer` | `mechanic_verification_documents(reviewed_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 32 | `fk_mdoc_uploader` | `mechanic_verification_documents(uploaded_by)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 33 | `fk_mech_area` | `mechanics(service_area_id)` | `service_areas(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 34 | `fk_mech_user` | `mechanics(user_id)` | `users(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 35 | `fk_mech_verifier` | `mechanics(verified_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 36 | `fk_merchant_user` | `merchants(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 37 | `fk_npref_user` | `notification_preferences(user_id)` | `users(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 38 | `fk_notif_user` | `notifications(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 39 | `fk_oitem_order` | `order_items(order_id)` | `orders(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 40 | `fk_oitem_product` | `order_items(product_id)` | `products(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 41 | `fk_ord_hist_order` | `order_status_history(order_id)` | `orders(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 42 | `fk_order_user` | `orders(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 43 | `fk_prt_user` | `password_reset_tokens(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 44 | `fk_pay_order` | `payment_transactions(order_id)` | `orders(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 45 | `fk_pay_user` | `payment_transactions(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 46 | `fk_compat_product` | `product_compatibility(product_id)` | `products(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 47 | `fk_img_product` | `product_images(product_id)` | `products(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 48 | `fk_prod_brand` | `products(brand_id)` | `machine_brands(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 49 | `fk_prod_category` | `products(product_category_id)` | `product_categories(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 50 | `fk_prod_machine` | `products(machine_category_id)` | `machine_categories(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 51 | `fk_prod_merchant` | `products(merchant_id)` | `merchants(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 52 | `fk_prod_seller_user` | `products(seller_user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 53 | `fk_pr_booking` | `provider_reviews(booking_id)` | `service_bookings(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 54 | `fk_pr_customer` | `provider_reviews(customer_user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 55 | `fk_pr_garage` | `provider_reviews(garage_id)` | `garages(id)` | `0..1 : 0..N` | RESTRICT | CASCADE |
| 56 | `fk_pr_mechanic` | `provider_reviews(mechanic_id)` | `mechanics(id)` | `0..1 : 0..N` | RESTRICT | CASCADE |
| 57 | `fk_psc_machine` | `provider_service_categories(machine_category_id)` | `machine_categories(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 58 | `fk_rpr_user` | `rare_part_requests(user_id)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 59 | `fk_ra_job_card` | `repair_attachments(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 60 | `fk_ra_uploader` | `repair_attachments(uploaded_by)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 61 | `fk_rei_estimate` | `repair_estimate_items(estimate_id)` | `repair_estimates(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 62 | `fk_rei_product` | `repair_estimate_items(product_id)` | `products(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 63 | `fk_re_creator` | `repair_estimates(created_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 64 | `fk_re_job_card` | `repair_estimates(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 65 | `fk_rii_invoice` | `repair_invoice_items(invoice_id)` | `repair_invoices(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 66 | `fk_ri_customer` | `repair_invoices(customer_id)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 67 | `fk_ri_garage` | `repair_invoices(garage_id)` | `garages(id)` | `0..1 : 0..N` | RESTRICT | RESTRICT |
| 68 | `fk_ri_job_card` | `repair_invoices(job_card_id)` | `repair_job_cards(id)` | `1 : 0..1` | RESTRICT | RESTRICT |
| 69 | `fk_rjc_booking` | `repair_job_cards(booking_id)` | `service_bookings(id)` | `1 : 0..1` | RESTRICT | RESTRICT |
| 70 | `fk_rjc_customer` | `repair_job_cards(customer_id)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 71 | `fk_rjc_garage` | `repair_job_cards(garage_id)` | `garages(id)` | `0..1 : 0..N` | RESTRICT | RESTRICT |
| 72 | `fk_rjc_mechanic` | `repair_job_cards(assigned_mechanic_id)` | `mechanics(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 73 | `fk_rjc_vehicle` | `repair_job_cards(vehicle_id)` | `customer_vehicles(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 74 | `fk_rjp_job_card` | `repair_job_parts(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 75 | `fk_rjp_order` | `repair_job_parts(marketplace_order_id)` | `orders(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 76 | `fk_rjp_order_item` | `repair_job_parts(marketplace_order_item_id)` | `order_items(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 77 | `fk_rjp_product` | `repair_job_parts(product_id)` | `products(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 78 | `fk_rjp_warranty` | `repair_job_parts(warranty_id)` | `repair_warranties(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 79 | `fk_rjsh_actor` | `repair_job_status_history(changed_by)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 80 | `fk_rjsh_job_card` | `repair_job_status_history(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 81 | `fk_rjt_job_card` | `repair_job_tasks(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 82 | `fk_rjt_mechanic` | `repair_job_tasks(assigned_mechanic_id)` | `mechanics(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 83 | `fk_rlc_job_card` | `repair_labour_charges(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 84 | `fk_rlc_mechanic` | `repair_labour_charges(mechanic_id)` | `mechanics(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 85 | `fk_rp_customer` | `repair_payments(customer_id)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 86 | `fk_rp_invoice` | `repair_payments(invoice_id)` | `repair_invoices(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 87 | `fk_rp_recorder` | `repair_payments(recorded_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 88 | `fk_rw_customer` | `repair_warranties(customer_id)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 89 | `fk_rw_job_card` | `repair_warranties(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 90 | `fk_rw_product` | `repair_warranties(product_id)` | `products(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 91 | `fk_rw_vehicle` | `repair_warranties(vehicle_id)` | `customer_vehicles(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 92 | `fk_rwc_customer` | `repair_warranty_claims(customer_id)` | `users(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 93 | `fk_rwc_job` | `repair_warranty_claims(job_card_id)` | `repair_job_cards(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 94 | `fk_rwc_reviewer` | `repair_warranty_claims(reviewed_by)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 95 | `fk_rwc_warranty` | `repair_warranty_claims(warranty_id)` | `repair_warranties(id)` | `1 : 0..N` | RESTRICT | RESTRICT |
| 96 | `fk_rev_product` | `reviews(product_id)` | `products(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 97 | `fk_rev_user` | `reviews(user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 98 | `fk_offer_merchant` | `seller_offers(merchant_id)` | `merchants(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 99 | `fk_offer_req` | `seller_offers(request_id)` | `rare_part_requests(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 100 | `fk_sbh_actor` | `service_booking_status_history(actor_user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 101 | `fk_sbh_booking` | `service_booking_status_history(booking_id)` | `service_bookings(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 102 | `fk_sb_assigned_mech` | `service_bookings(assigned_mechanic_id)` | `mechanics(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 103 | `fk_sb_cancelled_by` | `service_bookings(cancelled_by_user_id)` | `users(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 104 | `fk_sb_customer` | `service_bookings(customer_user_id)` | `users(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 105 | `fk_sb_cvehicle` | `service_bookings(customer_vehicle_id)` | `customer_vehicles(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 106 | `fk_sb_garage` | `service_bookings(garage_id)` | `garages(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 107 | `fk_sb_gservice` | `service_bookings(garage_service_id)` | `garage_services(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 108 | `fk_sb_mechanic` | `service_bookings(mechanic_id)` | `mechanics(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 109 | `fk_sb_mskill` | `service_bookings(mechanic_skill_id)` | `mechanic_skills(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 110 | `fk_shipevt_shipment` | `shipment_events(shipment_id)` | `shipments(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 111 | `fk_ship_courier` | `shipments(courier_partner_id)` | `courier_partners(id)` | `0..1 : 0..N` | RESTRICT | SET NULL |
| 112 | `fk_ship_order` | `shipments(order_id)` | `orders(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 113 | `fk_profile_user` | `user_profiles(user_id)` | `users(id)` | `1 : 0..1` | RESTRICT | CASCADE |
| 114 | `fk_witem_product` | `wishlist_items(product_id)` | `products(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 115 | `fk_witem_wishlist` | `wishlist_items(wishlist_id)` | `wishlists(id)` | `1 : 0..N` | RESTRICT | CASCADE |
| 116 | `fk_wish_user` | `wishlists(user_id)` | `users(id)` | `1 : 0..1` | RESTRICT | CASCADE |

---

## 7. How to Open These Files

- **Best interactive zoom (`partsbondhu_actual_erd.svg`):** Double-click or drag into Google Chrome / Microsoft Edge / Firefox, then press `Ctrl + +` / `Ctrl + scroll` to inspect any table or column crisply at any zoom level.
- **Image viewer / slides (`partsbondhu_actual_erd.png`):** Open in Windows Photos, IrfanView, or insert into presentations (native resolution `6560×3398 px`).
- **Academic printing / thesis appendix (`partsbondhu_actual_erd.pdf`):** Open in Chrome, Edge, or Adobe Acrobat Reader (single vector page `6560×3398 px`).
- **Mermaid source (`partsbondhu_actual_erd.mmd`):** Open in VS Code (with a Mermaid preview extension) or paste into https://mermaid.live (note: 66 tables × 782 columns is large for browser Mermaid renderers, so `.svg`/`.pdf` are recommended for viewing).
- **Spreadsheet audit (`partsbondhu_schema_inventory.csv`):** Open in Microsoft Excel, LibreOffice Calc, or Google Sheets to filter/sort all 782 columns, exact types, keys, and indexes.
