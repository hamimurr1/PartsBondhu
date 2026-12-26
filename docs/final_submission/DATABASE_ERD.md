# PartsBondhu — Complete Entity Relationship Diagram (Actual MariaDB Schema)

Generated directly from live `partsbondhu_db` `information_schema` (**65 tables**, **116 foreign keys**, **2 immutability triggers**).

## 1. Core Identity, Security & Platform Governance

```mermaid
erDiagram
  users {
    varchar id PK
    varchar name
    varchar email
    varchar phone
    varchar normalized_phone
    varchar password_hash
    enum role
  }
  user_profiles {
    int id PK
    varchar user_id FK
    varchar bio
    enum preferred_language
    varchar default_vehicle_brand
    varchar default_vehicle_model
    timestamp created_at
  }
  addresses {
    int id PK
    varchar user_id FK
    varchar label
    varchar recipient_name
    varchar phone
    varchar city
    varchar street_address
  }
  customer_vehicles {
    varchar id PK
    varchar user_id FK
    varchar machine_category_id FK
    varchar brand_id FK
    varchar brand_name
    varchar model_name
    smallint vehicle_year
  }
  audit_logs {
    bigint id PK
    varchar actor_user_id
    varchar actor_role
    varchar action
    varchar entity_type
    varchar entity_id
    varchar ip_address
  }
  notifications {
    varchar id PK
    varchar user_id FK
    enum type
    varchar title
    varchar message
    varchar link_url
    varchar reference_type
  }
  database_backups {
    varchar id PK
    varchar filename
    bigint file_size_bytes
    varchar checksum_sha256
    int table_count
    bigint total_rows
    varchar backup_method
  }
  users ||--o{ addresses : "user_id"
  users ||--o{ customer_vehicles : "user_id"
  users ||--o{ notifications : "user_id"
  users ||--o{ user_profiles : "user_id"
```

## 2. Multi-Vendor Spare Parts Marketplace & Fulfillment

```mermaid
erDiagram
  merchants {
    varchar id PK
    varchar user_id FK
    varchar shop_name
    varchar shop_name_bn
    varchar specialty
    varchar city
  }
  individual_sellers {
    varchar id PK
    varchar user_id FK
    varchar display_name
    varchar city
    varchar area
    varchar phone
  }
  machine_categories {
    varchar id PK
    varchar name
    varchar name_bn
    varchar description
    varchar icon
    varchar image_url
  }
  machine_brands {
    varchar id PK
    varchar machine_category_id FK
    varchar name
    varchar slug
    varchar origin_country
    timestamp created_at
  }
  machine_models {
    int id PK
    varchar brand_id FK
    varchar name
    varchar slug
    smallint year_start
    smallint year_end
  }
  product_categories {
    varchar id PK
    varchar name
    varchar name_bn
    varchar icon
    int parts_count
    timestamp created_at
  }
  products {
    varchar id PK
    varchar seller_user_id FK
    varchar merchant_id FK
    varchar machine_category_id FK
    varchar brand_id FK
    varchar product_category_id FK
  }
  product_images {
    int id PK
    varchar product_id FK
    varchar image_url
    tinyint is_primary
    smallint sort_order
    timestamp created_at
  }
  product_compatibility {
    int id PK
    varchar product_id FK
    varchar brand_name
    varchar model_name
    smallint year_from
    smallint year_to
  }
  inventory {
    int id PK
    varchar product_id FK
    varchar sku
    int stock_quantity
    int low_stock_threshold
    tinyint in_stock
  }
  inventory_movements {
    bigint id PK
    varchar product_id FK
    varchar actor_user_id
    enum movement_type
    int quantity_change
    int previous_quantity
  }
  carts {
    int id PK
    varchar user_id FK
    timestamp created_at
    timestamp updated_at
  }
  cart_items {
    int id PK
    int cart_id FK
    varchar product_id FK
    int quantity
    timestamp created_at
    timestamp updated_at
  }
  orders {
    varchar id PK
    varchar user_id FK
    decimal subtotal
    decimal delivery_fee
    decimal total_amount
    enum status
  }
  order_items {
    int id PK
    varchar order_id FK
    varchar product_id FK
    varchar merchant_id
    varchar seller_user_id
    varchar product_name
  }
  payment_transactions {
    varchar id PK
    varchar order_id FK
    varchar user_id FK
    enum method
    enum provider_mode
    decimal amount
  }
  shipments {
    varchar id PK
    varchar order_id FK
    varchar courier_partner_id FK
    varchar tracking_number
    enum provider_mode
    enum status
  }
  carts ||--o{ cart_items : "cart_id"
  products ||--o{ cart_items : "product_id"
  products ||--o{ inventory : "product_id"
  products ||--o{ inventory_movements : "product_id"
  machine_categories ||--o{ machine_brands : "machine_category_id"
  machine_brands ||--o{ machine_models : "brand_id"
  orders ||--o{ order_items : "order_id"
  products ||--o{ order_items : "product_id"
  orders ||--o{ payment_transactions : "order_id"
  machine_brands ||--o{ products : "brand_id"
  machine_categories ||--o{ products : "machine_category_id"
  merchants ||--o{ products : "merchant_id"
  product_categories ||--o{ products : "product_category_id"
  products ||--o{ product_compatibility : "product_id"
  products ||--o{ product_images : "product_id"
  orders ||--o{ shipments : "order_id"
```

## 3. Garage & Mechanic Service Network + Bookings

```mermaid
erDiagram
  service_areas {
    varchar id PK
    varchar city
    varchar area_name
    varchar zone_label
    decimal latitude
    decimal longitude
  }
  provider_service_categories {
    varchar id PK
    varchar slug
    varchar name
    varchar name_bn
    varchar description
    varchar machine_category_id FK
  }
  garages {
    varchar id PK
    varchar owner_user_id FK
    varchar name
    varchar slug
    text description
    varchar logo_url
    varchar service_area_id FK
    varchar verified_by FK
  }
  garage_services {
    varchar id PK
    varchar garage_id FK
    varchar category_id FK
    varchar machine_category_id FK
    varchar service_name
    varchar description
  }
  mechanics {
    varchar id PK
    varchar user_id FK
    varchar full_name
    varchar profile_photo_url
    varchar headline
    text bio
    varchar service_area_id FK
    varchar verified_by FK
  }
  mechanic_skills {
    varchar id PK
    varchar mechanic_id FK
    varchar category_id FK
    varchar skill_name
    enum proficiency_level
    tinyint years_experience
  }
  mechanic_availability {
    bigint id PK
    varchar mechanic_id FK
    tinyint day_of_week
    time start_time
    time end_time
    tinyint is_available
  }
  garage_mechanic_memberships {
    varchar id PK
    varchar garage_id FK
    varchar mechanic_id FK
    varchar invited_by_user_id FK
    varchar role_title
    enum status
  }
  service_bookings {
    varchar id PK
    varchar booking_code
    varchar customer_user_id FK
    enum provider_type
    varchar garage_id FK
    varchar mechanic_id FK
    varchar assigned_mechanic_id FK
    varchar garage_service_id FK
    varchar mechanic_skill_id FK
    varchar customer_vehicle_id FK
    varchar cancelled_by_user_id FK
  }
  service_booking_status_history {
    bigint id PK
    varchar booking_id FK
    varchar from_status
    varchar to_status
    varchar actor_user_id FK
    varchar actor_role
  }
  provider_reviews {
    bigint id PK
    varchar booking_id FK
    varchar customer_user_id FK
    varchar garage_id FK
    varchar mechanic_id FK
    tinyint rating
  }
  service_areas ||--o{ garages : "service_area_id"
  garages ||--o{ garage_mechanic_memberships : "garage_id"
  mechanics ||--o{ garage_mechanic_memberships : "mechanic_id"
  provider_service_categories ||--o{ garage_services : "category_id"
  garages ||--o{ garage_services : "garage_id"
  service_areas ||--o{ mechanics : "service_area_id"
  mechanics ||--o{ mechanic_availability : "mechanic_id"
  provider_service_categories ||--o{ mechanic_skills : "category_id"
  mechanics ||--o{ mechanic_skills : "mechanic_id"
  service_bookings ||--o{ provider_reviews : "booking_id"
  garages ||--o{ provider_reviews : "garage_id"
  mechanics ||--o{ provider_reviews : "mechanic_id"
  mechanics ||--o{ service_bookings : "assigned_mechanic_id"
  garages ||--o{ service_bookings : "garage_id"
  garage_services ||--o{ service_bookings : "garage_service_id"
  mechanics ||--o{ service_bookings : "mechanic_id"
  mechanic_skills ||--o{ service_bookings : "mechanic_skill_id"
  service_bookings ||--o{ service_booking_status_history : "booking_id"
```

## 4. Digital Repair Job Cards, Estimates, Invoices & Warranties

```mermaid
erDiagram
  repair_job_cards {
    varchar id PK
    varchar job_card_number
    varchar booking_id FK
    varchar customer_id FK
    varchar vehicle_id FK
    varchar garage_id FK
    varchar assigned_mechanic_id FK
  }
  repair_job_tasks {
    varchar id PK
    varchar job_card_id FK
    varchar task_title
    varchar task_description
    varchar assigned_mechanic_id FK
    enum task_status
  }
  repair_job_parts {
    varchar id PK
    varchar job_card_id FK
    varchar product_id FK
    varchar part_name
    int quantity
    decimal unit_price
    varchar marketplace_order_id FK
    int marketplace_order_item_id FK
    varchar warranty_id FK
  }
  repair_labour_charges {
    varchar id PK
    varchar job_card_id FK
    varchar mechanic_id FK
    varchar labour_description
    decimal hours
    decimal rate
  }
  repair_estimates {
    varchar id PK
    varchar job_card_id FK
    varchar estimate_number
    smallint revision_number
    decimal parts_total
    decimal labour_total
    varchar created_by FK
  }
  repair_estimate_items {
    varchar id PK
    varchar estimate_id FK
    enum item_type
    varchar description
    decimal quantity
    decimal unit_price
    varchar product_id FK
  }
  repair_invoices {
    varchar id PK
    varchar job_card_id FK
    varchar invoice_number
    varchar customer_id FK
    varchar garage_id FK
    decimal subtotal
  }
  repair_invoice_items {
    varchar id PK
    varchar invoice_id FK
    enum item_type
    varchar description
    decimal quantity
    decimal unit_price
  }
  repair_payments {
    varchar id PK
    varchar invoice_id FK
    varchar customer_id FK
    decimal amount
    enum payment_method
    enum provider_mode
    varchar recorded_by FK
  }
  repair_warranties {
    varchar id PK
    varchar job_card_id FK
    varchar customer_id FK
    varchar vehicle_id FK
    varchar product_id FK
    enum warranty_type
  }
  repair_warranty_claims {
    varchar id PK
    varchar warranty_id FK
    varchar job_card_id FK
    varchar customer_id FK
    text issue_description
    enum claim_status
    varchar reviewed_by FK
  }
  repair_attachments {
    varchar id PK
    varchar job_card_id FK
    varchar uploaded_by FK
    varchar file_path
    enum file_type
    varchar file_mime
  }
  repair_job_status_history {
    bigint id PK
    varchar job_card_id FK
    varchar old_status
    varchar new_status
    varchar changed_by FK
    varchar note
  }
  repair_job_cards ||--o{ repair_attachments : "job_card_id"
  repair_job_cards ||--o{ repair_estimates : "job_card_id"
  repair_estimates ||--o{ repair_estimate_items : "estimate_id"
  repair_job_cards ||--o{ repair_invoices : "job_card_id"
  repair_invoices ||--o{ repair_invoice_items : "invoice_id"
  repair_job_cards ||--o{ repair_job_parts : "job_card_id"
  repair_warranties ||--o{ repair_job_parts : "warranty_id"
  repair_job_cards ||--o{ repair_job_status_history : "job_card_id"
  repair_job_cards ||--o{ repair_job_tasks : "job_card_id"
  repair_job_cards ||--o{ repair_labour_charges : "job_card_id"
  repair_invoices ||--o{ repair_payments : "invoice_id"
  repair_job_cards ||--o{ repair_warranties : "job_card_id"
  repair_job_cards ||--o{ repair_warranty_claims : "job_card_id"
  repair_warranties ||--o{ repair_warranty_claims : "warranty_id"
```

## 5. Complete Foreign Key Reference Matrix (All 116 Relationships)

| Child Table | Foreign Key Column | Parent Table | Parent Column | Constraint |
|---|---|---|---|---|
| `addresses` | `user_id` | `users` | `id` | `fk_addr_user` |
| `carts` | `user_id` | `users` | `id` | `fk_cart_user` |
| `cart_items` | `cart_id` | `carts` | `id` | `fk_citem_cart` |
| `cart_items` | `product_id` | `products` | `id` | `fk_citem_product` |
| `complaints` | `user_id` | `users` | `id` | `fk_comp_user` |
| `customer_vehicles` | `brand_id` | `machine_brands` | `id` | `fk_cv_brand` |
| `customer_vehicles` | `machine_category_id` | `machine_categories` | `id` | `fk_cv_machine` |
| `customer_vehicles` | `user_id` | `users` | `id` | `fk_cv_user` |
| `device_tokens` | `user_id` | `users` | `id` | `fk_dtok_user` |
| `garages` | `owner_user_id` | `users` | `id` | `fk_garage_owner` |
| `garages` | `service_area_id` | `service_areas` | `id` | `fk_garage_area` |
| `garages` | `verified_by` | `users` | `id` | `fk_garage_verifier` |
| `garage_mechanic_memberships` | `garage_id` | `garages` | `id` | `fk_gmm_garage` |
| `garage_mechanic_memberships` | `invited_by_user_id` | `users` | `id` | `fk_gmm_inviter` |
| `garage_mechanic_memberships` | `mechanic_id` | `mechanics` | `id` | `fk_gmm_mechanic` |
| `garage_services` | `category_id` | `provider_service_categories` | `id` | `fk_gs_category` |
| `garage_services` | `garage_id` | `garages` | `id` | `fk_gs_garage` |
| `garage_services` | `machine_category_id` | `machine_categories` | `id` | `fk_gs_machine` |
| `garage_verification_documents` | `garage_id` | `garages` | `id` | `fk_gdoc_garage` |
| `garage_verification_documents` | `reviewed_by` | `users` | `id` | `fk_gdoc_reviewer` |
| `garage_verification_documents` | `uploaded_by` | `users` | `id` | `fk_gdoc_uploader` |
| `individual_sellers` | `user_id` | `users` | `id` | `fk_ind_seller_user` |
| `inventory` | `product_id` | `products` | `id` | `fk_inv_product` |
| `inventory_movements` | `product_id` | `products` | `id` | `fk_inv_mov_prod` |
| `machine_brands` | `machine_category_id` | `machine_categories` | `id` | `fk_brand_machine` |
| `machine_models` | `brand_id` | `machine_brands` | `id` | `fk_model_brand` |
| `mechanics` | `service_area_id` | `service_areas` | `id` | `fk_mech_area` |
| `mechanics` | `user_id` | `users` | `id` | `fk_mech_user` |
| `mechanics` | `verified_by` | `users` | `id` | `fk_mech_verifier` |
| `mechanic_availability` | `mechanic_id` | `mechanics` | `id` | `fk_ma_mechanic` |
| `mechanic_skills` | `category_id` | `provider_service_categories` | `id` | `fk_ms_category` |
| `mechanic_skills` | `mechanic_id` | `mechanics` | `id` | `fk_ms_mechanic` |
| `mechanic_verification_documents` | `mechanic_id` | `mechanics` | `id` | `fk_mdoc_mechanic` |
| `mechanic_verification_documents` | `reviewed_by` | `users` | `id` | `fk_mdoc_reviewer` |
| `mechanic_verification_documents` | `uploaded_by` | `users` | `id` | `fk_mdoc_uploader` |
| `merchants` | `user_id` | `users` | `id` | `fk_merchant_user` |
| `notifications` | `user_id` | `users` | `id` | `fk_notif_user` |
| `notification_preferences` | `user_id` | `users` | `id` | `fk_npref_user` |
| `orders` | `user_id` | `users` | `id` | `fk_order_user` |
| `order_items` | `order_id` | `orders` | `id` | `fk_oitem_order` |
| `order_items` | `product_id` | `products` | `id` | `fk_oitem_product` |
| `order_status_history` | `order_id` | `orders` | `id` | `fk_ord_hist_order` |
| `password_reset_tokens` | `user_id` | `users` | `id` | `fk_prt_user` |
| `payment_transactions` | `order_id` | `orders` | `id` | `fk_pay_order` |
| `payment_transactions` | `user_id` | `users` | `id` | `fk_pay_user` |
| `products` | `brand_id` | `machine_brands` | `id` | `fk_prod_brand` |
| `products` | `machine_category_id` | `machine_categories` | `id` | `fk_prod_machine` |
| `products` | `merchant_id` | `merchants` | `id` | `fk_prod_merchant` |
| `products` | `product_category_id` | `product_categories` | `id` | `fk_prod_category` |
| `products` | `seller_user_id` | `users` | `id` | `fk_prod_seller_user` |
| `product_compatibility` | `product_id` | `products` | `id` | `fk_compat_product` |
| `product_images` | `product_id` | `products` | `id` | `fk_img_product` |
| `provider_reviews` | `booking_id` | `service_bookings` | `id` | `fk_pr_booking` |
| `provider_reviews` | `customer_user_id` | `users` | `id` | `fk_pr_customer` |
| `provider_reviews` | `garage_id` | `garages` | `id` | `fk_pr_garage` |
| `provider_reviews` | `mechanic_id` | `mechanics` | `id` | `fk_pr_mechanic` |
| `provider_service_categories` | `machine_category_id` | `machine_categories` | `id` | `fk_psc_machine` |
| `rare_part_requests` | `user_id` | `users` | `id` | `fk_rpr_user` |
| `repair_attachments` | `job_card_id` | `repair_job_cards` | `id` | `fk_ra_job_card` |
| `repair_attachments` | `uploaded_by` | `users` | `id` | `fk_ra_uploader` |
| `repair_estimates` | `created_by` | `users` | `id` | `fk_re_creator` |
| `repair_estimates` | `job_card_id` | `repair_job_cards` | `id` | `fk_re_job_card` |
| `repair_estimate_items` | `estimate_id` | `repair_estimates` | `id` | `fk_rei_estimate` |
| `repair_estimate_items` | `product_id` | `products` | `id` | `fk_rei_product` |
| `repair_invoices` | `customer_id` | `users` | `id` | `fk_ri_customer` |
| `repair_invoices` | `garage_id` | `garages` | `id` | `fk_ri_garage` |
| `repair_invoices` | `job_card_id` | `repair_job_cards` | `id` | `fk_ri_job_card` |
| `repair_invoice_items` | `invoice_id` | `repair_invoices` | `id` | `fk_rii_invoice` |
| `repair_job_cards` | `assigned_mechanic_id` | `mechanics` | `id` | `fk_rjc_mechanic` |
| `repair_job_cards` | `booking_id` | `service_bookings` | `id` | `fk_rjc_booking` |
| `repair_job_cards` | `customer_id` | `users` | `id` | `fk_rjc_customer` |
| `repair_job_cards` | `garage_id` | `garages` | `id` | `fk_rjc_garage` |
| `repair_job_cards` | `vehicle_id` | `customer_vehicles` | `id` | `fk_rjc_vehicle` |
| `repair_job_parts` | `job_card_id` | `repair_job_cards` | `id` | `fk_rjp_job_card` |
| `repair_job_parts` | `marketplace_order_id` | `orders` | `id` | `fk_rjp_order` |
| `repair_job_parts` | `marketplace_order_item_id` | `order_items` | `id` | `fk_rjp_order_item` |
| `repair_job_parts` | `product_id` | `products` | `id` | `fk_rjp_product` |
| `repair_job_parts` | `warranty_id` | `repair_warranties` | `id` | `fk_rjp_warranty` |
| `repair_job_status_history` | `changed_by` | `users` | `id` | `fk_rjsh_actor` |
| `repair_job_status_history` | `job_card_id` | `repair_job_cards` | `id` | `fk_rjsh_job_card` |
| `repair_job_tasks` | `assigned_mechanic_id` | `mechanics` | `id` | `fk_rjt_mechanic` |
| `repair_job_tasks` | `job_card_id` | `repair_job_cards` | `id` | `fk_rjt_job_card` |
| `repair_labour_charges` | `job_card_id` | `repair_job_cards` | `id` | `fk_rlc_job_card` |
| `repair_labour_charges` | `mechanic_id` | `mechanics` | `id` | `fk_rlc_mechanic` |
| `repair_payments` | `customer_id` | `users` | `id` | `fk_rp_customer` |
| `repair_payments` | `invoice_id` | `repair_invoices` | `id` | `fk_rp_invoice` |
| `repair_payments` | `recorded_by` | `users` | `id` | `fk_rp_recorder` |
| `repair_warranties` | `customer_id` | `users` | `id` | `fk_rw_customer` |
| `repair_warranties` | `job_card_id` | `repair_job_cards` | `id` | `fk_rw_job_card` |
| `repair_warranties` | `product_id` | `products` | `id` | `fk_rw_product` |
| `repair_warranties` | `vehicle_id` | `customer_vehicles` | `id` | `fk_rw_vehicle` |
| `repair_warranty_claims` | `customer_id` | `users` | `id` | `fk_rwc_customer` |
| `repair_warranty_claims` | `job_card_id` | `repair_job_cards` | `id` | `fk_rwc_job` |
| `repair_warranty_claims` | `reviewed_by` | `users` | `id` | `fk_rwc_reviewer` |
| `repair_warranty_claims` | `warranty_id` | `repair_warranties` | `id` | `fk_rwc_warranty` |
| `reviews` | `product_id` | `products` | `id` | `fk_rev_product` |
| `reviews` | `user_id` | `users` | `id` | `fk_rev_user` |
| `seller_offers` | `merchant_id` | `merchants` | `id` | `fk_offer_merchant` |
| `seller_offers` | `request_id` | `rare_part_requests` | `id` | `fk_offer_req` |
| `service_bookings` | `assigned_mechanic_id` | `mechanics` | `id` | `fk_sb_assigned_mech` |
| `service_bookings` | `cancelled_by_user_id` | `users` | `id` | `fk_sb_cancelled_by` |
| `service_bookings` | `customer_user_id` | `users` | `id` | `fk_sb_customer` |
| `service_bookings` | `customer_vehicle_id` | `customer_vehicles` | `id` | `fk_sb_cvehicle` |
| `service_bookings` | `garage_id` | `garages` | `id` | `fk_sb_garage` |
| `service_bookings` | `garage_service_id` | `garage_services` | `id` | `fk_sb_gservice` |
| `service_bookings` | `mechanic_id` | `mechanics` | `id` | `fk_sb_mechanic` |
| `service_bookings` | `mechanic_skill_id` | `mechanic_skills` | `id` | `fk_sb_mskill` |
| `service_booking_status_history` | `actor_user_id` | `users` | `id` | `fk_sbh_actor` |
| `service_booking_status_history` | `booking_id` | `service_bookings` | `id` | `fk_sbh_booking` |
| `shipments` | `courier_partner_id` | `courier_partners` | `id` | `fk_ship_courier` |
| `shipments` | `order_id` | `orders` | `id` | `fk_ship_order` |
| `shipment_events` | `shipment_id` | `shipments` | `id` | `fk_shipevt_shipment` |
| `user_profiles` | `user_id` | `users` | `id` | `fk_profile_user` |
| `wishlists` | `user_id` | `users` | `id` | `fk_wish_user` |
| `wishlist_items` | `product_id` | `products` | `id` | `fk_witem_product` |
| `wishlist_items` | `wishlist_id` | `wishlists` | `id` | `fk_witem_wishlist` |
