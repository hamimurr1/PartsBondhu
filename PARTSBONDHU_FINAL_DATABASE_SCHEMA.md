# PartsBondhu — Final Normalized Database Schema (`partsbondhu_db`)

**Engine:** XAMPP MariaDB (`InnoDB`, `utf8mb4_unicode_ci`)  
**Total Tables:** `65`  
**Migrations Applied:** `001_initial_schema.sql` through `009_immutable_audit_triggers.sql`

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    users ||--o{ merchants : owns
    users ||--o{ garages : owns
    users ||--o| mechanics : profile
    users ||--o{ customer_vehicles : registers
    users ||--o{ orders : places
    users ||--o{ service_bookings : books

    machine_categories ||--o{ machine_brands : has
    machine_brands ||--o{ machine_models : has
    product_categories ||--o{ products : categorizes
    merchants ||--o{ products : lists
    products ||--|| inventory : tracks
    products ||--o{ product_compatibility : fits
    products ||--o{ product_images : displays

    garages ||--o{ garage_services : offers
    garages ||--o{ garage_mechanic_memberships : employs
    mechanics ||--o{ garage_mechanic_memberships : joins
    mechanics ||--o{ mechanic_skills : holds
    mechanics ||--o{ mechanic_availability : schedules

    service_bookings ||--o| repair_job_cards : initiates
    repair_job_cards ||--o{ repair_job_tasks : tracks
    repair_job_cards ||--o{ repair_job_parts : consumes
    repair_job_cards ||--o{ repair_labour_charges : bills
    repair_job_cards ||--o{ repair_estimates : proposes
    repair_job_cards ||--o| repair_invoices : settles
    repair_job_cards ||--o{ repair_warranties : grants
    repair_invoices ||--o{ repair_payments : records
    repair_warranties ||--o{ repair_warranty_claims : handles
```

---

## 2. All 65 Normalized Tables by Domain

1. **Identity, Auth & Security (`7`):** `users`, `user_profiles`, `addresses`, `password_reset_tokens`, `audit_logs`, `platform_settings`, `database_backups`
2. **Catalog & Multi-Vendor Marketplace (`10`):** `machine_categories`, `machine_brands`, `machine_models`, `product_categories` (all 10 automotive categories aligned in `007_category_alignment.sql`), `products`, `product_images`, `product_compatibility`, `inventory`, `inventory_movements`, `merchants`, `individual_sellers`
3. **Cart, Checkout, Orders & Logistics (`10`):** `carts`, `cart_items`, `wishlists`, `wishlist_items`, `orders`, `order_items`, `order_status_history`, `payment_transactions`, `shipping_configs`, `courier_partners`, `shipments`, `shipment_events`
4. **Rare Parts, Community & Notifications (`7`):** `rare_part_requests`, `seller_offers`, `reviews`, `complaints`, `banners`, `notifications`, `notification_preferences`, `device_tokens`
5. **Phase 5 Garage & Mechanic Service Network (`12`):** `service_areas`, `provider_service_categories`, `customer_vehicles`, `garages`, `garage_services`, `garage_verification_documents`, `mechanics`, `mechanic_skills`, `mechanic_availability`, `mechanic_verification_documents`, `garage_mechanic_memberships`, `service_bookings`, `service_booking_status_history`, `provider_reviews`
6. **Phase 6 Digital Repair Management (`13`):** `repair_job_cards`, `repair_job_tasks`, `repair_job_parts`, `repair_labour_charges`, `repair_estimates`, `repair_estimate_items`, `repair_invoices`, `repair_invoice_items`, `repair_payments`, `repair_warranties`, `repair_warranty_claims`, `repair_job_status_history`, `repair_attachments`

---

## 3. Foreign Key & Integrity Guarantees

- **1:1 Booking-to-Job Card Constraint:** `repair_job_cards.booking_id` is `UNIQUE`, preventing duplicate digital job cards per appointment.
- **Audit-Safe Deletion Rules & Append-Only Audit Triggers:** Invoices (`repair_invoices`), Job Cards (`repair_job_cards`), Warranties (`repair_warranties`), and Repair Payments (`repair_payments`) enforce `ON DELETE RESTRICT` on historical customer/garage relations so financial records are never silently orphaned. Additionally, [009_immutable_audit_triggers.sql](file:///c:/Users/Niloy/Downloads/PartsBondhu/backend/database/migrations/009_immutable_audit_triggers.sql) defines `trg_audit_logs_no_update` and `trg_audit_logs_no_delete` (`SIGNAL SQLSTATE '45000'`) so `audit_logs` records remain strictly append-only at the MariaDB engine level.
- **First-Login Credential Flag:** [008_first_login_credential_flag.sql](file:///c:/Users/Niloy/Downloads/PartsBondhu/backend/database/migrations/008_first_login_credential_flag.sql) adds `users.must_change_password` to enforce temporary password rotation before Super Admin write operations.
- **Server-Computed Totals:** `orders`, `repair_estimates`, and `repair_invoices` compute pricing/taxes/totals server-side inside transactions using authoritative DB values.
