import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool } from '../../src/config/db.js';
import { runMigrations } from '../migrate.js';
import {
  MACHINE_TYPES,
  BRANDS_BY_MACHINE,
  SUBSYSTEMS,
  SHOPS,
  PRODUCTS,
  RARE_PARTS_REQUESTS,
} from '../../../src/data/mockData.js';

export async function runSeeds() {
  await runMigrations();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Seed Users (Customer, Merchant, Individual Seller, Admin)
    const defaultHash = await bcrypt.hash('password123', 10);
    const seedUsers = [
      {
        id: 'user-001',
        name: 'Tarek Mahmud',
        email: 'tarek@partsbondhu.com',
        phone: '+880 1711-223344',
        role: 'customer',
        location: 'Mirpur DOHS, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
      {
        id: 'user-002',
        name: 'Haji Rafiqul Islam',
        email: 'rafiqul@bhaibhaimotors.com',
        phone: '+880 1712-445566',
        role: 'merchant',
        location: 'Bangshal, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
      {
        id: 'user-003',
        name: 'Shahed Ali',
        email: 'shahed.spares@gmail.com',
        phone: '+880 1918-776655',
        role: 'individual_seller',
        location: 'Dholairkhal, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
      {
        id: 'admin-001',
        name: 'System Administrator',
        email: 'admin@partsbondhu.com',
        phone: '+880 1800-000000',
        role: 'admin',
        location: 'Gulshan 2, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
    ];

    for (const u of seedUsers) {
      await conn.query(
        `INSERT INTO users (id, name, email, phone, password_hash, role, avatar_url, location, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), role=VALUES(role), location=VALUES(location), is_verified=VALUES(is_verified)`,
        [u.id, u.name, u.email, u.phone, defaultHash, u.role, u.avatar, u.location, u.verified]
      );
      await conn.query(
        `INSERT INTO user_profiles (user_id, preferred_language, default_vehicle_brand, default_vehicle_model)
         VALUES (?, 'bn', 'Yamaha', 'FZ-S V2/V3')
         ON DUPLICATE KEY UPDATE preferred_language=VALUES(preferred_language)`,
        [u.id]
      );
    }

    await conn.query(
      `INSERT INTO individual_sellers (id, user_id, display_name, city, area, phone, nid_verified, approval_status, rating, active_listings)
       VALUES ('ind-001', 'user-003', 'Shahed Auto Recycling', 'Dhaka', 'Dholairkhal', '+880 1918-776655', 1, 'approved', 4.70, 6)
       ON DUPLICATE KEY UPDATE display_name=VALUES(display_name), approval_status='approved'`
    );

    // 2. Seed Merchants (all 6 SHOPS owned by user-002 for Phase 1 dev + GPS coordinates)
    const SHOP_COORDS = {
      'shop-1': { lat: 23.7161, lng: 90.4024, lic: 'TR-DH-2016-8841' },
      'shop-2': { lat: 23.7042, lng: 90.4227, lic: 'TR-DH-2012-4410' },
      'shop-3': { lat: 23.9209, lng: 90.7176, lic: 'TR-NR-2014-3192' },
      'shop-4': { lat: 22.3333, lng: 91.8167, lic: 'TR-CTG-2011-7720' },
      'shop-5': { lat: 23.9999, lng: 90.4203, lic: 'TR-GZ-2017-5509' },
      'shop-6': { lat: 23.8069, lng: 90.3687, lic: 'TR-DH-2015-9934' },
    };
    for (const s of SHOPS) {
      const geo = SHOP_COORDS[s.id] || { lat: 23.8103, lng: 90.4125, lic: 'TR-BD-2020-1000' };
      await conn.query(
        `INSERT INTO merchants (id, user_id, shop_name, shop_name_bn, specialty, city, address, location_label, latitude, longitude, phone, image_url, cover_image_url, rating, reviews_count, verified, approval_status, badge, trade_license, established_year, opening_hours)
         VALUES (?, 'user-002', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE shop_name=VALUES(shop_name), latitude=VALUES(latitude), longitude=VALUES(longitude), rating=VALUES(rating), verified=VALUES(verified), approval_status='approved', trade_license=VALUES(trade_license)`,
        [
          s.id,
          s.name,
          s.nameBn || null,
          s.specialty,
          s.city,
          s.address,
          s.location,
          geo.lat,
          geo.lng,
          s.phone,
          s.image,
          s.coverImage,
          s.rating,
          s.reviewsCount,
          s.verified ? 1 : 0,
          s.badge,
          geo.lic,
          s.establishedYear,
          s.openingHours,
        ]
      );
    }

    // 3. Seed Machine Categories, Brands, Models & Product Categories
    for (const m of MACHINE_TYPES) {
      await conn.query(
        `INSERT INTO machine_categories (id, name, name_bn, description, icon, image_url, product_count)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), name_bn=VALUES(name_bn), product_count=VALUES(product_count)`,
        [m.id, m.name, m.nameBn, m.description, m.icon, m.image, m.productCount]
      );
    }

    const brandSlugToId = {};
    for (const [machineId, brands] of Object.entries(BRANDS_BY_MACHINE)) {
      for (const b of brands) {
        const canonicalId = b.id.replace('_car', '').replace('_tr', '');
        const uniqueBrandRowId = `${machineId}_${canonicalId}`;
        brandSlugToId[canonicalId] = brandSlugToId[canonicalId] || uniqueBrandRowId;
        brandSlugToId[b.id] = uniqueBrandRowId;

        await conn.query(
          `INSERT INTO machine_brands (id, machine_category_id, name, slug, origin_country)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE name=VALUES(name), origin_country=VALUES(origin_country)`,
          [uniqueBrandRowId, machineId, b.name, canonicalId, b.origin]
        );

        for (const modelName of b.popularModels || []) {
          const slug = modelName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          await conn.query(
            `INSERT INTO machine_models (brand_id, name, slug, year_start, year_end)
             VALUES (?, ?, ?, 2012, 2026)
             ON DUPLICATE KEY UPDATE name=VALUES(name)`,
            [uniqueBrandRowId, modelName, slug]
          );
        }
      }
    }

    for (const sub of SUBSYSTEMS) {
      await conn.query(
        `INSERT INTO product_categories (id, name, icon, parts_count)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), parts_count=VALUES(parts_count)`,
        [sub.id, sub.name, sub.icon, sub.count]
      );
    }

    // 4. Seed Products, Images, Compatibility & Inventory
    for (const p of PRODUCTS) {
      const brandRowId = `${p.machineType}_${p.brand}` || brandSlugToId[p.brand];
      const sellerUserId = p.seller?.id ? 'user-002' : 'user-003';

      // Ensure brand row exists cleanly even if brand naming varies slightly
      await conn.query(
        `INSERT IGNORE INTO machine_brands (id, machine_category_id, name, slug, origin_country)
         VALUES (?, ?, ?, ?, 'OEM')`,
        [brandRowId, p.machineType, p.brand.charAt(0).toUpperCase() + p.brand.slice(1), p.brand]
      );

      await conn.query(
        `INSERT INTO products (id, seller_user_id, merchant_id, machine_category_id, brand_id, product_category_id, primary_model, name, name_bn, part_number, condition_type, condition_description, price, original_price, description, specifications_json, rating, reviews_count, is_featured, is_popular, status, approval_status, listing_type, seller_contact, seller_location)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'approved', ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), price=VALUES(price), specifications_json=VALUES(specifications_json), rating=VALUES(rating), approval_status='approved'`,
        [
          p.id,
          sellerUserId,
          p.seller?.id || null,
          p.machineType,
          brandRowId,
          p.subsystem,
          p.model,
          p.name,
          p.nameBn || null,
          p.partNumber,
          p.condition || 'new',
          p.condition === 'used' ? 'Tested OEM salvage unit inspected by workshop technician.' : 'Factory sealed brand new spare part.',
          p.price,
          p.originalPrice || null,
          p.description || '',
          JSON.stringify(p.specifications || {}),
          p.rating || 4.5,
          p.reviewsCount || 0,
          p.isFeatured ? 1 : 0,
          p.isPopular ? 1 : 0,
          p.seller?.id ? 'merchant' : 'individual',
          p.seller?.id ? '+880 1712-445566' : '+880 1918-776655',
          p.seller?.location || 'Dhaka',
        ]
      );

      await conn.query('DELETE FROM product_images WHERE product_id = ?', [p.id]);
      for (let idx = 0; idx < (p.images || []).length; idx++) {
        await conn.query(
          `INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)`,
          [p.id, p.images[idx], idx === 0 ? 1 : 0, idx]
        );
      }

      const compatModelsText = p.specifications?.['Compatible Models'] || p.specifications?.Fitment || p.model;
      await conn.query('DELETE FROM product_compatibility WHERE product_id = ?', [p.id]);
      await conn.query(
        `INSERT INTO product_compatibility (product_id, brand_name, model_name, year_from, year_to, fitment_notes, is_verified)
         VALUES (?, ?, ?, 2012, 2026, ?, 1)`,
        [p.id, p.brand.charAt(0).toUpperCase() + p.brand.slice(1), p.model, String(compatModelsText).slice(0, 250)]
      );

      await conn.query(
        `INSERT INTO inventory (product_id, sku, stock_quantity, low_stock_threshold, in_stock, warehouse_location)
         VALUES (?, ?, ?, 5, ?, ?)
         ON DUPLICATE KEY UPDATE stock_quantity=VALUES(stock_quantity), in_stock=VALUES(in_stock)`,
        [
          p.id,
          `SKU-${p.id.toUpperCase()}`,
          p.stockCount ?? 10,
          p.inStock ? 1 : 0,
          p.seller?.location || 'Dhaka',
        ]
      );
    }

    // 5. Seed Sample Addresses, Cart, Wishlist, Orders, Reviews, Rare Part Requests & Offers
    await conn.query(
      `INSERT INTO addresses (id, user_id, label, recipient_name, phone, city, street_address, is_default)
       VALUES (1, 'user-001', 'Home', 'Tarek Mahmud', '+880 1711-223344', 'Dhaka', 'House 14, Road 5, Mirpur DOHS, Dhaka-1216', 1)
       ON DUPLICATE KEY UPDATE street_address=VALUES(street_address)`
    );

    await conn.query(
      `INSERT INTO orders (id, user_id, subtotal, delivery_fee, total_amount, status, payment_method, payment_status, delivery_method, shipping_city, recipient_name, recipient_phone, delivery_address, tracking_number)
       VALUES ('ORD-99201', 'user-001', 1350, 120, 1470, 'delivered', 'bkash', 'paid', 'courier', 'Dhaka', 'Tarek Mahmud', '+880 1711-223344', 'House 14, Road 5, Mirpur DOHS, Dhaka', 'REDX-DH-884920')
       ON DUPLICATE KEY UPDATE status=VALUES(status), payment_status='paid'`
    );
    await conn.query('DELETE FROM order_items WHERE order_id = ?', ['ORD-99201']);
    await conn.query(
      `INSERT INTO order_items (order_id, product_id, merchant_id, seller_user_id, product_name, part_number, unit_price, quantity, item_status)
       VALUES ('ORD-99201', 'pb-001', 'shop-1', 'user-002', 'Yamaha FZ-S V2/V3 Genuine Rear Disc Brake Pad Set', '2FB-W0046-00', 1350, 1, 'delivered')`
    );
    await conn.query('DELETE FROM order_status_history WHERE order_id = ?', ['ORD-99201']);
    await conn.query(
      `INSERT INTO order_status_history (order_id, status, note, actor_user_id)
       VALUES ('ORD-99201', 'pending', 'Order placed via sandbox demo checkout.', 'user-001'),
              ('ORD-99201', 'confirmed', 'Verified bKash sandbox payment confirmed.', 'user-002'),
              ('ORD-99201', 'delivered', 'Delivered via RedX Dhaka Hub.', 'user-002')`
    );
    await conn.query(
      `INSERT INTO payment_transactions (id, order_id, user_id, method, provider_mode, amount, currency, status, gateway_ref, account_masked, verified_at)
       VALUES ('PAY-99201', 'ORD-99201', 'user-001', 'bkash', 'sandbox_demo', 1470, 'BDT', 'verified', 'SBX-BKASH-99201', '01711****44', NOW())
       ON DUPLICATE KEY UPDATE status='verified'`
    );

    await conn.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', ['user-001']);
    const [[cartRow]] = await conn.query('SELECT id FROM carts WHERE user_id = ?', ['user-001']);
    if (cartRow) {
      await conn.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, 'pb-001', 2)
         ON DUPLICATE KEY UPDATE quantity=VALUES(quantity)`,
        [cartRow.id]
      );
    }

    await conn.query('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', ['user-001']);
    const [[wishRow]] = await conn.query('SELECT id FROM wishlists WHERE user_id = ?', ['user-001']);
    if (wishRow) {
      await conn.query(
        `INSERT IGNORE INTO wishlist_items (wishlist_id, product_id) VALUES (?, 'pb-001'), (?, 'pb-005')`,
        [wishRow.id, wishRow.id]
      );
    }

    await conn.query(
      `INSERT INTO reviews (product_id, user_id, order_id, rating, comment, status, is_verified_purchase)
       VALUES ('pb-001', 'user-001', 'ORD-99201', 5, 'Genuine OEM pad from Bangshal, fits Yamaha FZ V2 cleanly with zero noise.', 'published', 1)
       ON DUPLICATE KEY UPDATE rating=VALUES(rating), comment=VALUES(comment), order_id='ORD-99201', status='published'`
    );

    await conn.query(
      `INSERT IGNORE INTO inventory_movements (product_id, actor_user_id, movement_type, quantity_change, previous_quantity, new_quantity, reference_type, reference_id, note)
       VALUES ('pb-001', 'user-002', 'restock', 18, 0, 18, 'seed', 'INIT-001', 'Initial seeded warehouse inventory')`
    );

    for (const r of RARE_PARTS_REQUESTS) {
      await conn.query(
        `INSERT INTO rare_part_requests (id, user_id, customer_name, customer_city, customer_phone, machine_type, brand, model, part_name, part_number, description, reference_image_url, status)
         VALUES (?, 'user-001', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status=VALUES(status)`,
        [
          r.id,
          r.customerName,
          r.customerCity,
          r.customerPhone,
          r.machineType,
          r.brand,
          r.model,
          r.partName,
          r.partNumber,
          r.description,
          r.referenceImage,
          r.status,
        ]
      );

      for (const off of r.offers || []) {
        await conn.query(
          `INSERT INTO seller_offers (id, request_id, merchant_id, seller_user_id, seller_name, price, availability, delivery_days, condition_notes, status)
           VALUES (?, ?, ?, 'user-002', ?, ?, ?, ?, ?, 'pending')
           ON DUPLICATE KEY UPDATE price=VALUES(price), seller_user_id='user-002'`,
          [
            off.id,
            r.id,
            off.sellerId || null,
            off.sellerName,
            off.price,
            off.availability,
            off.deliveryDays,
            off.condition,
          ]
        );
      }
    }

    // 6. Phase 3 Seeds: Shipping Config, Courier Partners, Shipments, Banners, Complaints, Notifications
    await conn.query(
      `INSERT INTO shipping_configs (id, dhaka_base_fee, outside_dhaka_fee, express_bus_fee, pickup_fee, free_shipping_threshold, updated_by)
       VALUES ('default', 120, 180, 250, 0, 10000, 'admin-001')
       ON DUPLICATE KEY UPDATE dhaka_base_fee=VALUES(dhaka_base_fee)`
    );

    const couriers = [
      ['courier-steadfast', 'Steadfast Courier', 'steadfast', 'Dhaka Metro & 64 Districts', 'sandbox_mock', 120, 180, '1-2 Days', '+880 9612-000111'],
      ['courier-redx', 'RedX Logistics', 'redx', 'Dhaka, Chattogram, Sylhet & Urban Hubs', 'sandbox_mock', 120, 180, '1-3 Days', '+880 9610-007339'],
      ['courier-sundarban', 'Sundarban Courier Service', 'sundarban', 'Nationwide All 64 Districts', 'manual', 130, 190, '2-4 Days', '+880 2-9551635'],
      ['courier-sa', 'SA Paribahan Parcel', 'sa-paribahan', 'Heavy Engines & District Terminals', 'manual', 180, 250, '1-3 Days', '+880 2-9332052'],
    ];
    for (const c of couriers) {
      await conn.query(
        `INSERT INTO courier_partners (id, name, code, coverage_area, provider_type, base_fee_dhaka, base_fee_outside, estimated_days, contact_phone, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name=VALUES(name), base_fee_dhaka=VALUES(base_fee_dhaka)`,
        c
      );
    }

    await conn.query(
      `INSERT INTO shipments (id, order_id, courier_partner_id, tracking_number, provider_mode, status, estimated_delivery_date, dispatched_at, delivered_at, recipient_name, recipient_city, delivery_address, assigned_by)
       VALUES ('SHP-99201', 'ORD-99201', 'courier-redx', 'REDX-DH-884920', 'sandbox_mock', 'delivered', DATE_ADD(CURDATE(), INTERVAL 1 DAY), NOW(), NOW(), 'Tarek Mahmud', 'Dhaka', 'House 14, Road 5, Mirpur DOHS, Dhaka', 'admin-001')
       ON DUPLICATE KEY UPDATE status=VALUES(status)`
    );
    await conn.query('DELETE FROM shipment_events WHERE shipment_id = ?', ['SHP-99201']);
    await conn.query(
      `INSERT INTO shipment_events (shipment_id, status, location, description, actor_user_id)
       VALUES ('SHP-99201', 'assigned', 'Bangshal Hub, Dhaka', 'Assigned to RedX Logistics courier partner.', 'admin-001'),
              ('SHP-99201', 'picked_up', 'Bangshal Hub, Dhaka', 'Parcel collected from Bhai Bhai Motors & Spare Hub.', 'user-002'),
              ('SHP-99201', 'delivered', 'Mirpur DOHS, Dhaka', 'Delivered to recipient Tarek Mahmud.', 'admin-001')`
    );

    await conn.query(
      `INSERT INTO banners (id, title, title_bn, subtitle, badge_text, cta_label, cta_link, placement, is_active, sort_order, created_by)
       VALUES
         ('ban-001', 'Verified Bangshal & Dholairkhal Direct Sourcing', 'ভেরিফায়েড বংশাল ও ধোলাইখাল সরাসরি সোর্সিং', 'Genuine OEM brake, clutch & engine spares dispatched across 64 districts.', 'PLATFORM CAMPAIGN', 'Explore Verified Parts', '/marketplace', 'marketplace', 1, 1, 'admin-001'),
         ('ban-002', 'Heavy Machinery & Tractor Hydraulic Monsoon Check', 'ট্রাক্টর ও হেভি মেশিনারি হাইড্রোলিক সার্ভিস অফার', 'Compare Sonalika & Dongfeng hydraulic lift pumps with verified fitment.', 'FEATURED FLEET', 'Browse Agri Parts', '/marketplace?category=tractors', 'marketplace', 1, 2, 'admin-001')
       ON DUPLICATE KEY UPDATE title=VALUES(title), is_active=VALUES(is_active)`
    );

    await conn.query(
      `INSERT INTO complaints (id, user_id, order_id, product_id, subject, description, category, status)
       VALUES ('CMP-1001', 'user-001', 'ORD-99201', 'pb-001', 'Outer box seal slightly scuffed during transit', 'Part inside was genuine OEM and undamaged, flagging courier handling feedback.', 'delivery_issue', 'open')
       ON DUPLICATE KEY UPDATE subject=VALUES(subject)`
    );

    for (const u of seedUsers) {
      await conn.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [u.id]);
    }
    await conn.query(
      `INSERT IGNORE INTO notifications (id, user_id, type, title, message, link_url, reference_type, reference_id, is_read)
       VALUES ('NOTIF-INIT-1', 'user-001', 'order_status', 'Order #ORD-99201 Delivered', 'Your Yamaha FZ-S Brake Pad Set has been delivered via RedX Hub.', '/customer-dashboard?tab=orders', 'order', 'ORD-99201', 0),
              ('NOTIF-INIT-2', 'user-002', 'announcement', 'Welcome to PartsBondhu Phase 3 Courier Hub', 'Dispatch assignments and courier tracking tools are active in your Merchant Workspace.', '/merchant-dashboard?tab=orders', 'system', 'PHASE3', 0)`
    );

    await conn.query(
      `INSERT INTO platform_settings (id, platform_name, maintenance_mode, commission_rate, allow_merchant_registration, allow_seller_registration)
       VALUES ('default', 'PartsBondhu', 0, 5.00, 1, 1)
       ON DUPLICATE KEY UPDATE platform_name=VALUES(platform_name)`
    );

    await conn.query(
      `UPDATE users
       SET normalized_phone = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')
       WHERE phone IS NOT NULL AND TRIM(phone) != ''`
    );

    // 7. Phase 5 Seeds: Service Areas, Categories, Garages, Mechanics, Vehicles & Verified Sample Bookings
    const phase5Users = [
      {
        id: 'user-004',
        name: 'Mahmudul Hasan (Garage Owner)',
        email: 'garage@partsbondhu.com',
        phone: '+880 1720-112233',
        role: 'garage_owner',
        location: 'Mirpur 10, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
      {
        id: 'user-005',
        name: 'Ustad Abdul Karim',
        email: 'karim.mechanic@partsbondhu.com',
        phone: '+880 1721-334455',
        role: 'mechanic',
        location: 'Mirpur, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
      {
        id: 'user-006',
        name: 'Tanvir Ahmed EFI',
        email: 'tanvir.mechanic@partsbondhu.com',
        phone: '+880 1722-556677',
        role: 'mechanic',
        location: 'Mohakhali, Dhaka',
        avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=200&q=80',
        verified: 1,
      },
    ];

    for (const pu of phase5Users) {
      await conn.query(
        `INSERT INTO users (id, name, email, phone, normalized_phone, password_hash, role, avatar_url, location, is_verified, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), role=VALUES(role), location=VALUES(location), is_verified=VALUES(is_verified)`,
        [
          pu.id,
          pu.name,
          pu.email,
          pu.phone,
          pu.phone.replace(/[^0-9]/g, ''),
          defaultHash,
          pu.role,
          pu.avatar,
          pu.location,
          pu.verified,
        ]
      );
      await conn.query('INSERT IGNORE INTO user_profiles (user_id, preferred_language) VALUES (?, "bn")', [pu.id]);
      await conn.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [pu.id]);
    }

    const serviceAreas = [
      ['area-mirpur', 'Dhaka', 'Mirpur 10', 'Mirpur 10 & Kazipara Corridor, Dhaka', 23.8069, 90.3687],
      ['area-mohakhali', 'Dhaka', 'Mohakhali', 'Mohakhali & Tejgaon Industrial Link, Dhaka', 23.7778, 90.4057],
      ['area-uttara', 'Dhaka', 'Uttara', 'Uttara Sector 7-11 Auto Zone, Dhaka', 23.8759, 90.3795],
      ['area-bangshal', 'Dhaka', 'Bangshal', 'Bangshal & Nawabpur Auto Hub, Dhaka', 23.7196, 90.4041],
      ['area-dholairkhal', 'Dhaka', 'Dholairkhal', 'Dholairkhal Heavy Workshop Zone, Dhaka', 23.7042, 90.4285],
      ['area-gazipur', 'Gazipur', 'Board Bazar', 'Board Bazar Highway Service Strip, Gazipur', 23.9445, 90.3802],
      ['area-ctg-agrabad', 'Chattogram', 'Agrabad', 'Agrabad & Dewanhat Auto Zone, Chattogram', 22.3264, 91.8126],
      ['area-sylhet-amb', 'Sylhet', 'Amberkhana', 'Amberkhana & Zindabazar Service Point, Sylhet', 24.9045, 91.8697],
    ];
    for (const sa of serviceAreas) {
      await conn.query(
        `INSERT INTO service_areas (id, city, area_name, zone_label, latitude, longitude, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE zone_label=VALUES(zone_label), latitude=VALUES(latitude), longitude=VALUES(longitude)`,
        sa
      );
    }

    const serviceCategories = [
      ['svc-periodic', 'periodic-service', 'Periodic Maintenance', 'নিয়মিত সার্ভিসিং', 'Oil change, filter replacement & 24-point safety check', 'motorcycles', 'Wrench'],
      ['svc-engine-diag', 'engine-diagnostics', 'Engine & EFI Diagnostics', 'ইঞ্জিন ও ইএফআই ডায়াগনস্টিক', 'OBD-II scanning, compression check, timing & tuning', 'cars', 'Cpu'],
      ['svc-brake-clutch', 'brake-clutch', 'Brake & Clutch Overhaul', 'ব্রেক ও ক্লাচ মেরামত', 'Brake pad/disc service, ABS bleed & clutch plate kit fitment', 'motorcycles', 'Disc'],
      ['svc-suspension', 'suspension-steering', 'Suspension & Alignment', 'সাসপেনশন ও অ্যালাইনমেন্ট', 'Shock absorbers, fork seal, ball joint & wheel alignment', 'cars', 'Compass'],
      ['svc-ac-electrical', 'ac-electrical', 'Auto AC & Electrical', 'অটো এসি ও ইলেকট্রিক্যাল', 'Alternator, starter motor, wiring harness & AC gas refill', 'cars', 'Zap'],
      ['svc-roadside', 'roadside-rescue', 'Emergency Breakdown Assist', 'জরুরি ব্রেকডাউন সাপোর্ট', 'On-spot battery jumpstart, fuel system & mobile repair', null, 'ShieldAlert'],
      ['svc-heavy-hyd', 'heavy-hydraulic', 'Tractor & Diesel Overhaul', 'ট্রাক্টর ও ডিজেল ওভারহল', 'Hydraulic lift pump, diesel injector & commercial fleet care', 'tractors', 'Truck'],
    ];
    for (const sc of serviceCategories) {
      await conn.query(
        `INSERT INTO provider_service_categories (id, slug, name, name_bn, description, machine_category_id, icon, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name=VALUES(name), name_bn=VALUES(name_bn), description=VALUES(description)`,
        sc
      );
    }

    await conn.query(
      `INSERT INTO customer_vehicles (id, user_id, machine_category_id, brand_id, brand_name, model_name, vehicle_year, registration_no, fuel_type, mileage_km, is_default)
       VALUES
         ('veh-001', 'user-001', 'motorcycles', ?, 'Yamaha', 'FZ-S V3 ABS', 2021, 'Dhaka Metro La-44-1829', 'petrol', 18400, 1),
         ('veh-002', 'user-001', 'cars', ?, 'Toyota', 'Corolla Axio Hybrid', 2016, 'Dhaka Metro Ga-37-9041', 'hybrid', 64200, 0)
       ON DUPLICATE KEY UPDATE model_name=VALUES(model_name), mileage_km=VALUES(mileage_km)`,
      [brandSlugToId.yamaha || 'motorcycles_yamaha', brandSlugToId.toyota_car || brandSlugToId.toyota || 'cars_toyota']
    );

    await conn.query(
      `INSERT INTO garages
        (id, owner_user_id, name, slug, description, logo_url, cover_image_url, contact_phone, contact_email, address, city, area, service_area_id, latitude, longitude, opening_hours, facilities_json, supported_categories_json, supported_brands_json, verification_status, verified_by, verified_at, is_active, rating, reviews_count)
       VALUES
         ('gar-dhaka-01', 'user-004', 'Apex Moto & Auto Precision Garage', 'apex-moto-auto-precision-garage',
          'Full-service motorcycle and Japanese sedan diagnostic workshop in Mirpur 10 with computerized OBD scanner and dedicated OEM fitment bay.',
          'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=300&q=80',
          'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1000&q=80',
          '+880 1720-112233', 'garage@partsbondhu.com', 'Plot 18, Road 3, Mirpur 10 Roundabout, Dhaka',
          'Dhaka', 'Mirpur 10', 'area-mirpur', 23.8069, 90.3687,
          '09:00 AM - 09:30 PM (Sat-Thu)',
          '["Computerized OBD-II Scanner","Hydraulic Bike & Car Lift","Waiting Lounge","Digital Payment (bKash/Nagad)"]',
          '["motorcycles","cars"]',
          '["Yamaha","Honda","Bajaj","Suzuki","Toyota"]',
          'approved', 'admin-001', NOW(), 1, 5.00, 1),
         ('gar-dhaka-02', 'user-004', 'Tejgaon Hybrid & Diesel Works', 'tejgaon-hybrid-diesel-works',
          'Multi-bay car AC, hybrid battery health check, and light commercial diesel servicing center near Mohakhali-Tejgaon link road.',
          'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=300&q=80',
          'https://images.unsplash.com/photo-1530046339160-ce3e530c7d2f?auto=format&fit=crop&w=1000&q=80',
          '+880 1720-998877', 'garage@partsbondhu.com', '42 Tejgaon Industrial Link Road, Mohakhali, Dhaka',
          'Dhaka', 'Mohakhali', 'area-mohakhali', 23.7765, 90.4022,
          '08:30 AM - 08:00 PM (Sat-Thu)',
          '["Hybrid Inverter Diagnostic Rig","Automated AC Recovery","4-Post Car Lift","Diesel Injector Bench"]',
          '["cars","commercial","tractors"]',
          '["Toyota","Honda","Tata","Sonalika"]',
          'approved', 'admin-001', NOW(), 1, 0.00, 0)
       ON DUPLICATE KEY UPDATE name=VALUES(name), verification_status=VALUES(verification_status)`
    );

    const garageServices = [
      ['gsvc-01', 'gar-dhaka-01', 'svc-periodic', 'motorcycles', 'Full Synthetic Motorcycle Tune-Up', 'Engine oil flush, air filter clean, chain slack & brake adjustment', 'fixed', 850.00, 60],
      ['gsvc-02', 'gar-dhaka-01', 'svc-brake-clutch', 'motorcycles', 'Brake Pad & Caliper Service', 'Front & rear disc caliper inspection, pad replacement & DOT4 bleed', 'starting_from', 550.00, 45],
      ['gsvc-03', 'gar-dhaka-01', 'svc-engine-diag', 'cars', 'OBD-II Scan & Engine Fault Diagnosis', 'Full ECU live telemetry report & fault code clearing', 'fixed', 1200.00, 40],
      ['gsvc-04', 'gar-dhaka-02', 'svc-ac-electrical', 'cars', 'Car AC Gas Refill & Compressor Check', 'Vacuum leak test, R134a refrigerant recharge & cooling coil check', 'starting_from', 2200.00, 90],
      ['gsvc-05', 'gar-dhaka-02', 'svc-engine-diag', 'cars', 'Hybrid Battery & Cooling Duct Service', 'HV battery module voltage test & blower fan cleaning', 'quotation', null, 120],
    ];
    for (const gs of garageServices) {
      await conn.query(
        `INSERT INTO garage_services (id, garage_id, category_id, machine_category_id, service_name, description, pricing_type, price, estimated_duration_mins, is_available)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE service_name=VALUES(service_name), price=VALUES(price), pricing_type=VALUES(pricing_type)`,
        gs
      );
    }

    await conn.query(
      `INSERT INTO garage_verification_documents (id, garage_id, uploaded_by, doc_type, title, file_url, file_mime, status, reviewed_by, reviewed_at)
       VALUES ('gdoc-seed-01', 'gar-dhaka-01', 'user-004', 'trade_license', 'DNCC Workshop Trade License 2025-26', 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=600&q=80', 'image/jpeg', 'verified', 'admin-001', NOW())
       ON DUPLICATE KEY UPDATE status=VALUES(status)`
    );

    await conn.query(
      `INSERT INTO mechanics
        (id, user_id, full_name, profile_photo_url, headline, bio, experience_years, phone, city, area, service_area_id, latitude, longitude, supported_categories_json, supported_brands_json, qualifications_json, is_independent, is_available, verification_status, verified_by, verified_at, rating, reviews_count)
       VALUES
         ('mech-dhaka-01', 'user-005', 'Ustad Abdul Karim',
          'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80',
          'Master Motorcycle Engine & FI Specialist',
          '11 years rebuilding 150cc-250cc single & twin cylinder engines, valve shims, and FI throttle bodies across Mirpur workshops.',
          11, '+880 1721-334455', 'Dhaka', 'Mirpur 10', 'area-mirpur', 23.8081, 90.3694,
          '["motorcycles"]', '["Yamaha","Honda","Bajaj","Suzuki"]',
          '["BTEB Automotive Level-3 Certified","Yamaha FI Diagnostic Workshop Credential"]',
          1, 1, 'approved', 'admin-001', NOW(), 5.00, 1),
         ('mech-dhaka-02', 'user-006', 'Tanvir Ahmed EFI',
          'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80',
          'Independent Japanese Hybrid & Car Electrical Mechanic',
          'Specializes in on-site Corolla/Axio/Premio hybrid fault tracing, ABS actuator bleeding, and mobile emergency recovery.',
          8, '+880 1722-556677', 'Dhaka', 'Mohakhali', 'area-mohakhali', 23.7784, 90.4063,
          '["cars","commercial"]', '["Toyota","Honda","Nissan"]',
          '["BITAC Auto-Electrical & ECU Scanning Diploma","Hybrid Safety Level-2"]',
          1, 1, 'approved', 'admin-001', NOW(), 0.00, 0)
       ON DUPLICATE KEY UPDATE full_name=VALUES(full_name), verification_status=VALUES(verification_status)`
    );

    const mechSkills = [
      ['mskill-01', 'mech-dhaka-01', 'svc-brake-clutch', 'Motorcycle Clutch & Gearbox Overhaul', 'master', 11, 'fixed', 750.00],
      ['mskill-02', 'mech-dhaka-01', 'svc-engine-diag', 'FI Fuel Injector & Valve Clearance Tuning', 'master', 9, 'fixed', 950.00],
      ['mskill-03', 'mech-dhaka-02', 'svc-ac-electrical', 'On-Site Hybrid & ECU Scan Recovery', 'senior', 8, 'starting_from', 1100.00],
      ['mskill-04', 'mech-dhaka-02', 'svc-roadside', 'Emergency Roadside Jumpstart & Sensor Reset', 'senior', 8, 'fixed', 900.00],
    ];
    for (const ms of mechSkills) {
      await conn.query(
        `INSERT INTO mechanic_skills (id, mechanic_id, category_id, skill_name, proficiency_level, years_experience, pricing_type, base_fee)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE skill_name=VALUES(skill_name), base_fee=VALUES(base_fee)`,
        ms
      );
    }

    for (const mId of ['mech-dhaka-01', 'mech-dhaka-02']) {
      for (const day of [0, 1, 2, 3, 4, 6]) {
        await conn.query(
          `INSERT INTO mechanic_availability (mechanic_id, day_of_week, start_time, end_time, is_available)
           VALUES (?, ?, '09:00:00', '20:00:00', 1)
           ON DUPLICATE KEY UPDATE is_available=VALUES(is_available)`,
          [mId, day]
        );
      }
    }

    await conn.query(
      `INSERT INTO garage_mechanic_memberships (id, garage_id, mechanic_id, invited_by_user_id, role_title, status, responded_at)
       VALUES ('gmm-seed-01', 'gar-dhaka-01', 'mech-dhaka-01', 'user-004', 'Lead Engine Specialist', 'active', NOW())
       ON DUPLICATE KEY UPDATE status=VALUES(status)`
    );

    await conn.query(
      `INSERT INTO service_bookings
        (id, booking_code, customer_user_id, provider_type, garage_id, assigned_mechanic_id, garage_service_id, service_name_snapshot, pricing_type_snapshot, quoted_price, customer_vehicle_id, vehicle_type, vehicle_brand, vehicle_model, vehicle_year, vehicle_reg_no, problem_description, service_location, preferred_date, preferred_time_slot, scheduled_date, scheduled_time_slot, status, completed_at)
       VALUES
         ('BK-SEED-001', 'PB-SRV-1001', 'user-001', 'garage', 'gar-dhaka-01', 'mech-dhaka-01', 'gsvc-01',
          'Full Synthetic Motorcycle Tune-Up', 'fixed', 850.00, 'veh-001',
          'motorcycles', 'Yamaha', 'FZ-S V3 ABS', 2021, 'Dhaka Metro La-44-1829',
          '18,000km periodic engine oil flush, spark plug gap check and chain tension adjustment.',
          'Mirpur DOHS, Dhaka', DATE_SUB(CURDATE(), INTERVAL 5 DAY), '11:00 AM',
          DATE_SUB(CURDATE(), INTERVAL 5 DAY), '11:00 AM', 'completed', DATE_SUB(NOW(), INTERVAL 5 DAY))
       ON DUPLICATE KEY UPDATE status=VALUES(status), customer_vehicle_id=VALUES(customer_vehicle_id)`
    );

    await conn.query(
      `INSERT IGNORE INTO service_booking_status_history (booking_id, from_status, to_status, actor_user_id, actor_role, note)
       VALUES ('BK-SEED-001', NULL, 'pending', 'user-001', 'customer', 'Customer requested periodic tune-up.'),
              ('BK-SEED-001', 'pending', 'confirmed', 'user-004', 'garage_owner', 'Assigned Ustad Abdul Karim at 11:00 AM bay.'),
              ('BK-SEED-001', 'confirmed', 'completed', 'user-005', 'mechanic', 'Tune-up and chain calibration completed.')`
    );

    await conn.query(
      `INSERT INTO provider_reviews (booking_id, customer_user_id, garage_id, mechanic_id, rating, comment, status)
       VALUES ('BK-SEED-001', 'user-001', 'gar-dhaka-01', 'mech-dhaka-01', 5,
               'Exact torque check on Yamaha FZ-S and transparent 850 BDT billing. Highly recommended.', 'published')
       ON DUPLICATE KEY UPDATE comment=VALUES(comment)`
    );

    // 8. Phase 6 Seed: Digital Job Card, Tasks, Estimate, Invoice, Cash Payment & Service Warranty for BK-SEED-001
    await conn.query(
      `INSERT INTO repair_job_cards
        (id, job_card_number, booking_id, customer_id, vehicle_id, garage_id, assigned_mechanic_id,
         customer_reported_problem, diagnosis, inspection_notes, repair_recommendations,
         diagnostic_fee_authorized, actual_start_date, actual_completion_date, repair_status, approval_status, closed_at)
       VALUES
        ('JOB-SEED-001', 'PB-JC-1001', 'BK-SEED-001', 'user-001', 'veh-001', 'gar-dhaka-01', 'mech-dhaka-01',
         '18,000km periodic engine oil flush, spark plug gap check and chain tension adjustment.',
         'Oil viscosity degraded at 18,400km; drive chain slack measured 38mm (spec 25-30mm); front brake pads 65% remaining.',
         'Battery 12.7V healthy, fork seals dry, coolant & airbox dust cleared.',
         'Recommend replacing chain sprocket kit around 22,000km milestone.',
         1, DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY), 'closed', 'approved', DATE_SUB(NOW(), INTERVAL 5 DAY))
       ON DUPLICATE KEY UPDATE repair_status=VALUES(repair_status), vehicle_id=VALUES(vehicle_id)`
    );

    await conn.query(
      `INSERT IGNORE INTO repair_job_tasks
        (id, job_card_id, task_title, task_description, assigned_mechanic_id, task_status, task_notes, started_at, completed_at)
       VALUES
        ('RJT-SEED-01', 'JOB-SEED-001', 'Engine Oil Flush & Filter Check', 'Drained old oil and torqued drain bolt to 20 Nm.', 'mech-dhaka-01', 'completed', 'Clean magnetic drain plug.', DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY)),
        ('RJT-SEED-02', 'JOB-SEED-001', 'Chain Slack & Brake Inspection', 'Adjusted chain slack to 28mm and lubricated O-rings.', 'mech-dhaka-01', 'completed', 'Test ridden 1km without rattle.', DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY))`
    );

    await conn.query(
      `INSERT INTO repair_labour_charges (id, job_card_id, mechanic_id, labour_description, hours, rate, total_amount)
       VALUES ('RLC-SEED-01', 'JOB-SEED-001', 'mech-dhaka-01', 'Full Synthetic Periodic Tune-Up & Chain Calibration', 1.00, 850.00, 850.00)
       ON DUPLICATE KEY UPDATE total_amount=VALUES(total_amount)`
    );

    await conn.query(
      `INSERT INTO repair_estimates
        (id, job_card_id, estimate_number, revision_number, parts_total, labour_total, additional_charges, discount, tax, grand_total, notes, approval_status, customer_approved_at, created_by)
       VALUES
        ('EST-SEED-01', 'JOB-SEED-001', 'PB-EST-1001-R1', 1, 0.00, 850.00, 0.00, 0.00, 0.00, 850.00, 'Standard periodic tune-up labour rate.', 'approved', DATE_SUB(NOW(), INTERVAL 5 DAY), 'user-004')
       ON DUPLICATE KEY UPDATE grand_total=VALUES(grand_total)`
    );

    await conn.query(
      `INSERT INTO repair_invoices
        (id, job_card_id, invoice_number, customer_id, garage_id, subtotal, discount, tax, total_amount, amount_paid, amount_due, payment_status, invoice_status, issued_at)
       VALUES
        ('INV-SEED-01', 'JOB-SEED-001', 'PB-INV-1001', 'user-001', 'gar-dhaka-01', 850.00, 0.00, 0.00, 850.00, 850.00, 0.00, 'paid', 'paid', DATE_SUB(NOW(), INTERVAL 5 DAY))
       ON DUPLICATE KEY UPDATE payment_status=VALUES(payment_status)`
    );

    await conn.query(
      `INSERT IGNORE INTO repair_invoice_items (id, invoice_id, item_type, description, quantity, unit_price, total_price, reference_id)
       VALUES ('RII-SEED-01', 'INV-SEED-01', 'labour', 'Full Synthetic Periodic Tune-Up & Chain Calibration', 1.00, 850.00, 850.00, 'RLC-SEED-01')`
    );

    await conn.query(
      `INSERT INTO repair_payments
        (id, invoice_id, customer_id, amount, payment_method, provider_mode, transaction_reference, payment_status, recorded_by, paid_at)
       VALUES
        ('RPAY-SEED-01', 'INV-SEED-01', 'user-001', 850.00, 'cash', 'cash_counter', 'CASH-SEED-1001', 'verified', 'user-004', DATE_SUB(NOW(), INTERVAL 5 DAY))
       ON DUPLICATE KEY UPDATE payment_status=VALUES(payment_status)`
    );

    await conn.query(
      `INSERT INTO repair_warranties
        (id, job_card_id, customer_id, vehicle_id, warranty_type, warranty_description, start_date, end_date, warranty_status, terms)
       VALUES
        ('RW-SEED-01', 'JOB-SEED-001', 'user-001', 'veh-001', 'repair_service',
         '30-Day Periodic Tune-Up & Chain Calibration Workmanship Warranty',
         DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), 'active',
         'Covers chain tension slip and drain plug workmanship defects within 30 days or 1,000km.')
       ON DUPLICATE KEY UPDATE warranty_status=VALUES(warranty_status), vehicle_id=VALUES(vehicle_id)`
    );

    await conn.query(
      `INSERT IGNORE INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
       VALUES
        ('JOB-SEED-001', NULL, 'created', 'user-004', 'Digital job card initialized from accepted booking PB-SRV-1001.'),
        ('JOB-SEED-001', 'created', 'approved', 'user-001', 'Customer approved 850 BDT periodic service estimate.'),
        ('JOB-SEED-001', 'approved', 'completed', 'user-005', 'All inspection & tune-up tasks completed.'),
        ('JOB-SEED-001', 'completed', 'closed', 'user-004', 'Final invoice PB-INV-1001 paid in full and warranty issued.')`
    );

    await conn.commit();
    console.log(`[seed] Seeded ${seedUsers.length} users, ${SHOPS.length} shops, ${PRODUCTS.length} products, and rare part requests.`);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeeds()
    .then(() => {
      console.log('[seed] Database seeding completed cleanly.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[seed] Seeding failed:', err);
      process.exit(1);
    });
}
