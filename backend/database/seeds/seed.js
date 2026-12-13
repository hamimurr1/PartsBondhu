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
