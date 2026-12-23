# PartsBondhu Phase 6 — Database Schema & Relationships

**Migration File:** [`006_phase6_repair_management.sql`](file:///c:/Users/Niloy/Downloads/PartsBondhu/backend/database/migrations/006_phase6_repair_management.sql)  
**Engine:** InnoDB (`utf8mb4_unicode_ci`) | **Live Extracted ERD:** [`database-erd-phase6.mmd`](file:///c:/Users/Niloy/Downloads/PartsBondhu/docs/database-erd-phase6.mmd)

## Schema Design Principles

1. **Historical Record Preservation:** Core operational, billing, and warranty tables (`repair_job_cards`, `repair_estimates`, `repair_invoices`, `repair_payments`, `repair_warranties`, `repair_warranty_claims`) enforce `ON DELETE RESTRICT` against `users`, `garages`, and `service_bookings` so suspension or account deactivation never erases financial or repair audit trails.
2. **Authoritative Server Calculation:** Estimates and invoices store server-computed line items and totals (`subtotal`, `discount`, `tax`, `total_amount`, `amount_paid`, `amount_due`).
3. **Stock Integrity:** `repair_job_parts` links to existing `products(id)`, `orders(id)`, and `order_items(id)`. Adding parts to an estimate never deducts `inventory.stock_quantity`; stock deduction executes strictly once inside Phase 2's transactional order flow.

## New Phase 6 Tables (12 Tables)

| Table | Purpose | Key Foreign Keys |
| :--- | :--- | :--- |
| `repair_job_cards` | 1:1 digital job card per accepted/confirmed booking (`booking_id UNIQUE`) | `booking_id -> service_bookings.id`, `customer_id -> users.id`, `vehicle_id -> customer_vehicles.id`, `garage_id -> garages.id`, `assigned_mechanic_id -> mechanics.id` |
| `repair_job_tasks` | Granular checklist tasks with `started_at` / `completed_at` | `job_card_id -> repair_job_cards.id`, `assigned_mechanic_id -> mechanics.id` |
| `repair_warranties` | Issued spare-part, workmanship, or combined warranties | `job_card_id -> repair_job_cards.id`, `customer_id -> users.id`, `vehicle_id -> customer_vehicles.id`, `product_id -> products.id` |
| `repair_warranty_claims` | Customer warranty claims & workshop/admin review outcome | `warranty_id -> repair_warranties.id`, `job_card_id -> repair_job_cards.id`, `customer_id -> users.id`, `reviewed_by -> users.id` |
| `repair_job_parts` | Catalog, external, or customer-supplied parts for a job | `job_card_id -> repair_job_cards.id`, `product_id -> products.id`, `marketplace_order_id -> orders.id`, `marketplace_order_item_id -> order_items.id`, `warranty_id -> repair_warranties.id` |
| `repair_labour_charges` | Hourly mechanic & diagnostic labour entries | `job_card_id -> repair_job_cards.id`, `mechanic_id -> mechanics.id` |
| `repair_estimates` | Versioned estimate revisions & customer approval decisions | `job_card_id -> repair_job_cards.id`, `created_by -> users.id` |
| `repair_estimate_items` | Breakdown rows (part, labour, diagnostic, additional_fee) | `estimate_id -> repair_estimates.id`, `product_id -> products.id` |
| `repair_invoices` | 1:1 finalized digital invoice per job card (`job_card_id UNIQUE`) | `job_card_id -> repair_job_cards.id`, `customer_id -> users.id`, `garage_id -> garages.id` |
| `repair_invoice_items` | Immutable line items snapshot on the digital invoice | `invoice_id -> repair_invoices.id` |
| `repair_payments` | Partial/full cash, COD, and sandbox payment ledger (zero PIN/OTP/CVV) | `invoice_id -> repair_invoices.id`, `customer_id -> users.id`, `recorded_by -> users.id` |
| `repair_job_status_history` | Append-only state transition timeline per job card | `job_card_id -> repair_job_cards.id`, `changed_by -> users.id` |
| `repair_attachments` | Private inspection / before-after photos & diagnostic PDFs | `job_card_id -> repair_job_cards.id`, `uploaded_by -> users.id` |

*(Also extended `notifications.type` and `complaints.category` ENUMs to support repair, estimate, invoice, payment, and warranty workflows.)*
