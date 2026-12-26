/**
 * PartsBondhu — Idempotent Bangladesh-Based Realistic Demonstration Data Seeder
 *
 * Usage:
 *   npm run seed:bd          (Insert or idempotently update DEMO/SAMPLE records without touching real data)
 *   npm run seed:bd:clean    (Safely remove ONLY demo-bd-* demonstration records)
 *
 * Safety Guarantees:
 * - Never resets the database or deletes existing user accounts/records.
 * - Uses deterministic `demo-bd-*` primary keys + ON DUPLICATE KEY UPDATE.
 * - All phone numbers, emails (*.demo@partsbondhu.test), licenses, and prices are illustrative DEMO records only.
 */

import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool } from '../../src/config/db.js';
import { runMigrations } from '../migrate.js';

const DEMO_PREFIX = 'demo-bd-%';

export async function cleanBangladeshDemoData() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    const cleanupStatements = [
      ["provider_reviews", "DELETE FROM provider_reviews WHERE booking_id LIKE ? OR garage_id LIKE ? OR mechanic_id LIKE ? OR customer_user_id LIKE ?"],
      ["repair_warranty_claims", "DELETE FROM repair_warranty_claims WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_warranties", "DELETE FROM repair_warranties WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_payments", "DELETE FROM repair_payments WHERE id LIKE ? OR invoice_id LIKE ?"],
      ["repair_invoice_items", "DELETE FROM repair_invoice_items WHERE id LIKE ? OR invoice_id LIKE ?"],
      ["repair_invoices", "DELETE FROM repair_invoices WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_estimate_items", "DELETE FROM repair_estimate_items WHERE id LIKE ? OR estimate_id LIKE ?"],
      ["repair_estimates", "DELETE FROM repair_estimates WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_labour_charges", "DELETE FROM repair_labour_charges WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_job_parts", "DELETE FROM repair_job_parts WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_job_tasks", "DELETE FROM repair_job_tasks WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_job_status_history", "DELETE FROM repair_job_status_history WHERE job_card_id LIKE ?"],
      ["repair_attachments", "DELETE FROM repair_attachments WHERE id LIKE ? OR job_card_id LIKE ?"],
      ["repair_job_cards", "DELETE FROM repair_job_cards WHERE id LIKE ?"],
      ["service_booking_status_history", "DELETE FROM service_booking_status_history WHERE booking_id LIKE ?"],
      ["service_bookings", "DELETE FROM service_bookings WHERE id LIKE ?"],
      ["garage_mechanic_memberships", "DELETE FROM garage_mechanic_memberships WHERE id LIKE ? OR garage_id LIKE ? OR mechanic_id LIKE ?"],
      ["mechanic_availability", "DELETE FROM mechanic_availability WHERE mechanic_id LIKE ?"],
      ["mechanic_skills", "DELETE FROM mechanic_skills WHERE id LIKE ? OR mechanic_id LIKE ?"],
      ["mechanics", "DELETE FROM mechanics WHERE id LIKE ?"],
      ["garage_services", "DELETE FROM garage_services WHERE id LIKE ? OR garage_id LIKE ?"],
      ["garages", "DELETE FROM garages WHERE id LIKE ?"],
      ["customer_vehicles", "DELETE FROM customer_vehicles WHERE id LIKE ?"],
      ["product_compatibility", "DELETE FROM product_compatibility WHERE product_id LIKE ?"],
      ["product_images", "DELETE FROM product_images WHERE product_id LIKE ?"],
      ["inventory_movements", "DELETE FROM inventory_movements WHERE product_id LIKE ?"],
      ["inventory", "DELETE FROM inventory WHERE product_id LIKE ?"],
      ["products", "DELETE FROM products WHERE id LIKE ?"],
      ["merchants", "DELETE FROM merchants WHERE id LIKE ?"],
      ["addresses", "DELETE FROM addresses WHERE user_id LIKE ?"],
      ["user_profiles", "DELETE FROM user_profiles WHERE user_id LIKE ?"],
      ["users", "DELETE FROM users WHERE id LIKE ?"],
      ["service_areas", "DELETE FROM service_areas WHERE id LIKE ?"],
    ];

    for (const [, sql] of cleanupStatements) {
      const qMarks = (sql.match(/\?/g) || []).length;
      await conn.query(sql, Array(qMarks).fill(DEMO_PREFIX));
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();
    console.log('[seed:bd:clean] Removed all demo-bd-* demonstration records safely.');
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function runBangladeshDemoSeed() {
  await runMigrations();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const demoPassHash = await bcrypt.hash('DemoPass@2026', 10);

    // -------------------------------------------------------------------------
    // 1. Bangladesh Service Areas (Dhaka neighborhoods + Regional districts)
    // -------------------------------------------------------------------------
    const demoAreas = [
      ['demo-bd-area-mohammadpur', 'Dhaka', 'Mohammadpur', 'Mohammadpur, Dhaka-1207', 23.7662, 90.3589],
      ['demo-bd-area-jatrabari', 'Dhaka', 'Jatrabari', 'Jatrabari, Dhaka-1204', 23.7104, 90.4348],
      ['demo-bd-area-dhanmondi', 'Dhaka', 'Dhanmondi', 'Dhanmondi, Dhaka-1209', 23.7461, 90.3742],
      ['demo-bd-area-gulistan', 'Dhaka', 'Gulistan', 'Gulistan & Fulbaria Auto Corridor, Dhaka-1000', 23.7259, 90.4119],
      ['demo-bd-area-narayanganj', 'Narayanganj', 'Chashara', 'Chashara, Narayanganj-1400', 23.6238, 90.4996],
      ['demo-bd-area-narsingdi', 'Narsingdi', 'Velanagar', 'Velanagar, Narsingdi-1600', 23.9209, 90.7176],
      ['demo-bd-area-cumilla', 'Cumilla', 'Kandirpar', 'Kandirpar, Cumilla-3500', 23.4607, 91.1809],
    ];
    for (const [id, city, areaName, zoneLabel, lat, lng] of demoAreas) {
      await conn.query(
        `INSERT INTO service_areas (id, city, area_name, zone_label, latitude, longitude, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE zone_label=VALUES(zone_label), latitude=VALUES(latitude), longitude=VALUES(longitude), is_active=1`,
        [id, city, areaName, zoneLabel, lat, lng]
      );
    }

    // -------------------------------------------------------------------------
    // 2. Machine Brands & Models (Common Bangladesh Car & Motorcycle Fleet)
    // -------------------------------------------------------------------------
    const carBrands = [
      ['cars_toyota', 'cars', 'Toyota', 'toyota', 'Japan'],
      ['cars_honda', 'cars', 'Honda', 'honda', 'Japan'],
      ['cars_nissan', 'cars', 'Nissan', 'nissan', 'Japan'],
      ['cars_suzuki', 'cars', 'Suzuki', 'suzuki', 'Japan'],
      ['cars_mitsubishi', 'cars', 'Mitsubishi', 'mitsubishi', 'Japan'],
    ];
    for (const [id, mc, name, slug, origin] of carBrands) {
      await conn.query(
        `INSERT INTO machine_brands (id, machine_category_id, name, slug, origin_country)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), origin_country=VALUES(origin_country)`,
        [id, mc, name, slug, origin]
      );
    }

    const demoModels = [
      ['cars_toyota', 'Axio', 'axio', 2008, 2022],
      ['cars_toyota', 'Corolla', 'corolla', 2005, 2024],
      ['cars_toyota', 'Premio', 'premio', 2008, 2022],
      ['cars_toyota', 'Allion', 'allion', 2008, 2022],
      ['cars_toyota', 'Hiace', 'hiace', 2006, 2024],
      ['cars_honda', 'Vezel', 'vezel', 2013, 2023],
      ['cars_honda', 'Civic', 'civic', 2008, 2024],
      ['cars_honda', 'Grace', 'grace', 2014, 2022],
      ['cars_nissan', 'X-Trail', 'x-trail', 2012, 2023],
      ['cars_suzuki', 'Swift', 'swift', 2010, 2024],
      ['cars_mitsubishi', 'Lancer', 'lancer', 2007, 2018],
    ];
    for (const [brandId, name, slug, ys, ye] of demoModels) {
      await conn.query(
        `INSERT INTO machine_models (brand_id, name, slug, year_start, year_end)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), year_start=VALUES(year_start), year_end=VALUES(year_end)`,
        [brandId, name, slug, ys, ye]
      );
    }

    // -------------------------------------------------------------------------
    // 3. Demo Users (Customers, Merchants, Garage Owners, Mechanics)
    // -------------------------------------------------------------------------
    const demoUsers = [
      // Merchants
      ['demo-bd-u-merch-1', 'Md. Shafiqur Rahman (Demo Merchant)', 'rahman.merchant.demo@partsbondhu.test', '+880 1700-110001', 'merchant', 'Bangshal, Dhaka'],
      ['demo-bd-u-merch-2', 'Md. Karim Uddin (Demo Merchant)', 'karim.merchant.demo@partsbondhu.test', '+880 1700-110002', 'merchant', 'Dholai Khal, Dhaka'],
      ['demo-bd-u-merch-3', 'Nasir Ahmed (Demo Merchant)', 'dhaka.supply.demo@partsbondhu.test', '+880 1700-110003', 'merchant', 'Mirpur 10, Dhaka'],
      ['demo-bd-u-merch-4', 'Al-Amin Chowdhury (Demo Merchant)', 'alamin.merchant.demo@partsbondhu.test', '+880 1800-110004', 'merchant', 'Agrabad, Chattogram'],
      ['demo-bd-u-merch-5', 'Mizanur Rahman (Demo Merchant)', 'brothers.merchant.demo@partsbondhu.test', '+880 1700-110005', 'merchant', 'Board Bazar, Gazipur'],
      // Garage Owners
      ['demo-bd-u-gar-1', 'Anisur Rahman (Demo Garage Owner)', 'rahman.garage.demo@partsbondhu.test', '+880 1700-220001', 'garage_owner', 'Mohammadpur, Dhaka'],
      ['demo-bd-u-gar-2', 'Foysal Ahmed (Demo Garage Owner)', 'narsingdi.garage.demo@partsbondhu.test', '+880 1700-220002', 'garage_owner', 'Velanagar, Narsingdi'],
      ['demo-bd-u-gar-3', 'Dr. Ashraful Alam (Demo Garage Owner)', 'carclinic.demo@partsbondhu.test', '+880 1700-220003', 'garage_owner', 'Dhanmondi, Dhaka'],
      ['demo-bd-u-gar-4', 'Nurul Amin (Demo Garage Owner)', 'alamin.garage.demo@partsbondhu.test', '+880 1700-220004', 'garage_owner', 'Chashara, Narayanganj'],
      ['demo-bd-u-gar-5', 'Kamal Uddin (Demo Garage Owner)', 'modern.garage.demo@partsbondhu.test', '+880 1800-220005', 'garage_owner', 'Agrabad, Chattogram'],
      // Mechanics
      ['demo-bd-u-mech-1', 'Md. Rakib Hossain', 'rakib.mech.demo@partsbondhu.test', '+880 1700-330001', 'mechanic', 'Mohammadpur, Dhaka'],
      ['demo-bd-u-mech-2', 'Md. Hasan Mahmud', 'hasan.mech.demo@partsbondhu.test', '+880 1700-330002', 'mechanic', 'Dhanmondi, Dhaka'],
      ['demo-bd-u-mech-3', 'Abdul Karim', 'karim.senior.demo@partsbondhu.test', '+880 1700-330003', 'mechanic', 'Dholai Khal, Dhaka'],
      ['demo-bd-u-mech-4', 'Md. Sohel Rana', 'sohel.mech.demo@partsbondhu.test', '+880 1700-330004', 'mechanic', 'Velanagar, Narsingdi'],
      ['demo-bd-u-mech-5', 'Arif Hossain', 'arif.mech.demo@partsbondhu.test', '+880 1700-330005', 'mechanic', 'Chashara, Narayanganj'],
      ['demo-bd-u-mech-6', 'Md. Tanvir Ahmed', 'tanvir.mech.demo@partsbondhu.test', '+880 1800-330006', 'mechanic', 'Agrabad, Chattogram'],
      ['demo-bd-u-mech-7', 'Md. Shakil Ahmed', 'shakil.mech.demo@partsbondhu.test', '+880 1700-330007', 'mechanic', 'Uttara, Dhaka'],
      ['demo-bd-u-mech-8', 'Md. Mehedi Hasan', 'mehedi.mech.demo@partsbondhu.test', '+880 1700-330008', 'mechanic', 'Jatrabari, Dhaka'],
      ['demo-bd-u-mech-9', 'Md. Nazmul Islam', 'nazmul.mech.demo@partsbondhu.test', '+880 1700-330009', 'mechanic', 'Mirpur 10, Dhaka'],
      ['demo-bd-u-mech-10', 'Md. Faruk Hossain', 'faruk.mech.demo@partsbondhu.test', '+880 1700-330010', 'mechanic', 'Gulistan, Dhaka'],
      ['demo-bd-u-mech-11', 'Rubel Mia', 'rubel.mech.demo@partsbondhu.test', '+880 1700-330011', 'mechanic', 'Gulistan, Dhaka'],
      ['demo-bd-u-mech-12', 'Md. Sajib Ahmed', 'sajib.mech.demo@partsbondhu.test', '+880 1700-330012', 'mechanic', 'Board Bazar, Gazipur'],
      ['demo-bd-u-mech-13', 'Md. Imran Hossain', 'imran.mech.demo@partsbondhu.test', '+880 1700-330013', 'mechanic', 'Kandirpar, Cumilla'],
      ['demo-bd-u-mech-14', 'Kamrul Islam', 'kamrul.mech.demo@partsbondhu.test', '+880 1700-330014', 'mechanic', 'Mohammadpur, Dhaka'],
      ['demo-bd-u-mech-15', 'Shahin Babu', 'shahin.mech.demo@partsbondhu.test', '+880 1700-330015', 'mechanic', 'Dhanmondi, Dhaka'],
      ['demo-bd-u-mech-16', 'Javed Ahmed', 'javed.mech.demo@partsbondhu.test', '+880 1700-330016', 'mechanic', 'Velanagar, Narsingdi'],
      // Customers
      ['demo-bd-u-cust-1', 'Md. Tanvirul Islam (Demo)', 'tanvirul.cust.demo@partsbondhu.test', '+880 1700-440001', 'customer', 'Uttara Sector 7, Dhaka'],
      ['demo-bd-u-cust-2', 'Nusrat Jahan Mim (Demo)', 'nusrat.cust.demo@partsbondhu.test', '+880 1700-440002', 'customer', 'Dhanmondi 27, Dhaka'],
      ['demo-bd-u-cust-3', 'Kamrul Hasan (Demo)', 'kamrul.cust.demo@partsbondhu.test', '+880 1700-440003', 'customer', 'Chashara, Narayanganj'],
      ['demo-bd-u-cust-4', 'Farhana Yasmin (Demo)', 'farhana.cust.demo@partsbondhu.test', '+880 1800-440004', 'customer', 'Agrabad, Chattogram'],
      ['demo-bd-u-cust-5', 'Shakib Al Hasan Chowdhury (Demo)', 'shakib.cust.demo@partsbondhu.test', '+880 1700-440005', 'customer', 'Kandirpar, Cumilla'],
    ];

    for (const [id, name, email, phone, role, location] of demoUsers) {
      await conn.query(
        `INSERT INTO users (id, name, email, phone, password_hash, role, avatar_url, location, is_verified, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
         ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), role=VALUES(role), location=VALUES(location), is_verified=1, is_active=1`,
        [id, name, email, phone, demoPassHash, role, 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80', location]
      );
      await conn.query(
        `INSERT INTO user_profiles (user_id, bio, preferred_language, default_vehicle_brand, default_vehicle_model)
         VALUES (?, 'DEMO/SAMPLE profile seeded for university project demonstration.', 'bn', 'Toyota', 'Axio')
         ON DUPLICATE KEY UPDATE bio=VALUES(bio)`,
        [id]
      );
    }

    // -------------------------------------------------------------------------
    // 4. Demo Merchants (5 Authentic Bangladeshi Auto Part Hubs)
    // -------------------------------------------------------------------------
    const demoMerchants = [
      ['demo-bd-shop-rahman', 'demo-bd-u-merch-1', 'Rahman Auto Parts', 'রহমান অটো পার্টস (ডেমো)', 'Japanese Sedan Filters, Ignition & Engine Components [DEMO]', 'Dhaka', '74 Bangshal Road, Dhaka-1100', 'Bangshal, Dhaka', 23.7165, 90.4029, '+880 1700-110001', 'Premier BD Demo Merchant', 'DEMO-TR-DHK-101', 2012],
      ['demo-bd-shop-karim', 'demo-bd-u-merch-2', 'Karim Motors & Parts', 'করিম মোটরস অ্যান্ড পার্টস (ডেমো)', 'Transmission, Clutch Kits & Alternators [DEMO]', 'Dhaka', '39 Dholai Khal Auto Market, Dhaka-1100', 'Dholai Khal, Dhaka', 23.7048, 90.4222, '+880 1700-110002', 'Dholai Khal Demo Hub', 'DEMO-TR-DHK-102', 2005],
      ['demo-bd-shop-dhaka', 'demo-bd-u-merch-3', 'Dhaka Auto Supply', 'ঢাকা অটো সাপ্লাই (ডেমো)', 'Brake Systems, Cooling Radiators & Interior Accessories [DEMO]', 'Dhaka', '18 Begum Rokeya Sarani, Mirpur 10, Dhaka-1216', 'Mirpur 10, Dhaka', 23.8069, 90.3687, '+880 1700-110003', 'Verified Demo Supplier', 'DEMO-TR-DHK-103', 2015],
      ['demo-bd-shop-alamin', 'demo-bd-u-merch-4', 'Al-Amin Motors', 'আল-আমিন মোটরস (ডেমো)', 'SUV Suspension, Brake Discs & Reconditioned Body Panels [DEMO]', 'Chattogram', '104 Sheikh Mujib Road, Agrabad, Chattogram', 'Agrabad, Chattogram', 22.3264, 91.8124, '+880 1800-110004', 'Chattogram Demo Hub', 'DEMO-TR-CTG-104', 2013],
      ['demo-bd-shop-brothers', 'demo-bd-u-merch-5', 'Brothers Auto Parts', 'ব্রাদার্স অটো পার্টস (ডেমো)', 'Commercial Hiace Filters, Tyres, Wheels & Service Kits [DEMO]', 'Gazipur', '22 Dhaka-Mymensingh Highway, Board Bazar, Gazipur', 'Board Bazar, Gazipur', 23.9462, 90.3821, '+880 1700-110005', 'Highway Parts Demo', 'DEMO-TR-GZP-105', 2018],
    ];

    for (const [id, userId, name, nameBn, spec, city, addr, loc, lat, lng, phone, badge, lic, year] of demoMerchants) {
      await conn.query(
        `INSERT INTO merchants (id, user_id, shop_name, shop_name_bn, specialty, city, address, location_label, latitude, longitude, phone, image_url, cover_image_url, rating, reviews_count, verified, approval_status, badge, trade_license, established_year, opening_hours)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=600&q=80', 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=1200&q=80', 4.80, 42, 1, 'approved', ?, ?, ?, '09:00 AM - 09:00 PM (Sat-Thu)')
         ON DUPLICATE KEY UPDATE shop_name=VALUES(shop_name), specialty=VALUES(specialty), city=VALUES(city), location_label=VALUES(location_label), latitude=VALUES(latitude), longitude=VALUES(longitude), verified=1, approval_status='approved'`,
        [id, userId, name, nameBn, spec, city, addr, loc, lat, lng, phone, badge, lic, year]
      );
    }

    // -------------------------------------------------------------------------
    // 5. Demo Garages (10 Bangladesh Garages across Requested Cities/Areas)
    // -------------------------------------------------------------------------
    const demoGarages = [
      ['demo-bd-gar-rahman', 'demo-bd-u-gar-1', 'Rahman Auto Care', 'rahman-auto-care-demo', 'DEMO/SAMPLE workshop specializing in Toyota & Honda periodic servicing, oil/filter changes, and computerized OBD-II scanning in Mohammadpur.', '+880 1700-220001', 'rahman.garage.demo@partsbondhu.test', 'House 19, Tajmahal Road, Mohammadpur, Dhaka-1207', 'Dhaka', 'Mohammadpur', 'demo-bd-area-mohammadpur', 23.7662, 90.3589, '09:00 AM - 09:30 PM (Sat-Thu)', ['Computerized OBD-II Scanner', '2-Post Car Lift', 'AC Recovery Bay', 'Customer Waiting Lounge'], ['cars', 'motorcycles'], ['Toyota', 'Honda', 'Suzuki'], 'approved', 4.85, 36],
      ['demo-bd-gar-narsingdi', 'demo-bd-u-gar-2', 'Narsingdi Motor Works', 'narsingdi-motor-works-demo', 'DEMO/SAMPLE multi-bay highway service center in Narsingdi handling brake overhauls, suspension work, and highway emergency diagnostics.', '+880 1700-220002', 'narsingdi.garage.demo@partsbondhu.test', 'Plot 8, Velanagar Highway Link, Narsingdi-1600', 'Narsingdi', 'Velanagar', 'demo-bd-area-narsingdi', 23.9209, 90.7176, '08:30 AM - 09:00 PM (Daily)', ['Hydraulic Lift', 'Wheel Alignment Rack', 'Highway Breakdown Unit'], ['cars', 'commercial'], ['Toyota', 'Suzuki', 'Nissan'], 'approved', 4.72, 24],
      ['demo-bd-gar-carclinic', 'demo-bd-u-gar-3', 'Dhaka Car Clinic', 'dhaka-car-clinic-demo', 'DEMO/SAMPLE hybrid & Japanese sedan precision diagnostic center in Dhanmondi for Toyota Axio, Premio, Allion, Honda Vezel, and Grace.', '+880 1700-220003', 'carclinic.demo@partsbondhu.test', 'Road 9/A, Satmasjid Road, Dhanmondi, Dhaka-1209', 'Dhaka', 'Dhanmondi', 'demo-bd-area-dhanmondi', 23.7461, 90.3742, '09:00 AM - 09:30 PM (Sat-Thu)', ['Hybrid Battery Analyzer', 'EFI Injector Bench', 'bKash/Nagad Digital Billing'], ['cars'], ['Toyota', 'Honda', 'Nissan'], 'approved', 4.91, 51],
      ['demo-bd-gar-alamin', 'demo-bd-u-gar-4', 'Al-Amin Auto Engineering', 'al-amin-auto-eng-demo', 'DEMO/SAMPLE mechanical engineering workshop in Narayanganj covering electrical alternators, cooling radiators, and cylinder head work.', '+880 1700-220004', 'alamin.garage.demo@partsbondhu.test', '45 BB Road, Chashara, Narayanganj-1400', 'Narayanganj', 'Chashara', 'demo-bd-area-narayanganj', 23.6238, 90.4996, '08:30 AM - 08:30 PM (Sat-Thu)', ['Lathe & Head Surfacing', 'Alternator Test Rig', 'Radiator Pressure Tester'], ['cars', 'commercial'], ['Toyota', 'Mitsubishi', 'Nissan'], 'approved', 4.78, 29],
      ['demo-bd-gar-karim', 'demo-bd-u-gar-1', 'M/S Karim Automobile', 'ms-karim-automobile-demo', 'DEMO/SAMPLE heritage mechanical bay in Dholai Khal handling clutch assemblies, transmissions, and commercial Hiace diesel maintenance.', '+880 1700-220001', 'karim.auto.demo@partsbondhu.test', '112 Dholai Khal Link Road, Dhaka-1100', 'Dhaka', 'Dholai Khal', 'area-dholairkhal', 23.7042, 90.4227, '08:30 AM - 09:00 PM (Sat-Thu)', ['Gearbox Rebuild Pit', 'Heavy Commercial Hoist', 'Genuine Spare Sourcing'], ['cars', 'commercial'], ['Toyota', 'Mitsubishi', 'Suzuki'], 'approved', 4.82, 44],
      ['demo-bd-gar-bhaibhai', 'demo-bd-u-gar-4', 'Bhai Bhai Auto Service', 'bhai-bhai-auto-service-demo', 'DEMO/SAMPLE fast-turnaround workshop near Jatrabari & Bangshal corridor offering brake pads, tyres, wheel balancing, and express servicing.', '+880 1700-220004', 'bhaibhai.garage.demo@partsbondhu.test', '28 Shahid Farooq Road, Jatrabari, Dhaka-1204', 'Dhaka', 'Jatrabari', 'demo-bd-area-jatrabari', 23.7104, 90.4348, '08:00 AM - 10:00 PM (Daily)', ['3D Wheel Alignment', 'Tyre Changer & Balancer', 'Express Oil Pit'], ['cars', 'motorcycles'], ['Toyota', 'Honda', 'Yamaha', 'Suzuki'], 'approved', 4.69, 31],
      ['demo-bd-gar-modern', 'demo-bd-u-gar-5', 'Modern Motor Workshop', 'modern-motor-workshop-demo', 'DEMO/SAMPLE Chattogram flagship workshop servicing Nissan X-Trail, Honda Vezel, and Toyota sedans with full digital job card reporting.', '+880 1800-220005', 'modern.garage.demo@partsbondhu.test', 'Plot 14, CDA Avenue / Agrabad Link, Chattogram-4100', 'Chattogram', 'Agrabad', 'area-ctg-agrabad', 22.3264, 91.8124, '09:00 AM - 09:00 PM (Sat-Thu)', ['4-Post Alignment Lift', 'Computerized AC Servicing', 'Digital Job Cards'], ['cars'], ['Nissan', 'Toyota', 'Honda'], 'approved', 4.87, 38],
      ['demo-bd-gar-uttara', 'demo-bd-u-gar-3', 'Uttara Hybrid Care [DEMO]', 'uttara-hybrid-care-demo', 'DEMO/SAMPLE Uttara Sector-7 hybrid diagnostics, cabin AC service, and brake inspection garage.', '+880 1700-220003', 'uttara.garage.demo@partsbondhu.test', 'House 12, Road 4, Sector 7, Uttara, Dhaka-1230', 'Dhaka', 'Uttara', 'area-uttara', 23.8728, 90.3984, '09:30 AM - 09:30 PM (Sat-Thu)', ['Hybrid Cooling Flush', 'ABS Brake Bleeding', 'Customer Lounge'], ['cars'], ['Toyota', 'Honda'], 'approved', 4.84, 19],
      ['demo-bd-gar-gazipur', 'demo-bd-u-gar-2', 'Gazipur Highway Workshop [DEMO]', 'gazipur-highway-workshop-demo', 'DEMO/SAMPLE commercial & passenger vehicle workshop along Dhaka-Mymensingh Highway near Board Bazar, Gazipur.', '+880 1700-220002', 'gazipur.garage.demo@partsbondhu.test', 'Plot 5, Board Bazar, Gazipur-1704', 'Gazipur', 'Board Bazar', 'area-gazipur', 23.9462, 90.3821, '08:00 AM - 09:30 PM (Daily)', ['Commercial Van Bay', 'Coolant & Radiator Flush'], ['cars', 'commercial'], ['Toyota', 'Suzuki', 'Tata Motors'], 'approved', 4.65, 14],
      ['demo-bd-gar-gulistan', 'demo-bd-u-gar-1', 'Gulistan Express Auto Works [DEMO]', 'gulistan-express-auto-works-demo', 'DEMO/SAMPLE central Dhaka workshop near Gulistan & Fulbaria offering motorcycle chain/brake repair, sedan tune-ups, and commercial diesel checks.', '+880 1700-220006', 'gulistan.garage.demo@partsbondhu.test', '14 Bangabandhu Avenue Link, Gulistan, Dhaka-1000', 'Dhaka', 'Gulistan', 'demo-bd-area-gulistan', 23.7259, 90.4119, '08:30 AM - 09:30 PM (Sat-Thu)', ['Motorcycle Quick Bay', 'Brake & Clutch Pit', 'Battery Testing Rig'], ['cars', 'motorcycles', 'commercial'], ['Toyota', 'Honda', 'Yamaha', 'Bajaj'], 'approved', 4.74, 18],
      ['demo-bd-gar-cumilla-hub', 'demo-bd-u-gar-5', 'Cumilla Highway Auto Care [DEMO]', 'cumilla-highway-auto-care-demo', 'DEMO/SAMPLE active workshop in Kandirpar, Cumilla handling Dhaka-Chattogram highway emergency cooling, brake pads, and EFI diagnostics.', '+880 1800-220006', 'cumilla.hub.demo@partsbondhu.test', '22 Race Course Link, Kandirpar, Cumilla-3500', 'Cumilla', 'Kandirpar', 'demo-bd-area-cumilla', 23.4618, 91.1846, '08:30 AM - 09:00 PM (Daily)', ['Highway Diagnostics', 'AC & Cooling Bay', 'Tyre Inflation & Check'], ['cars', 'motorcycles'], ['Toyota', 'Honda', 'Suzuki', 'Bajaj'], 'approved', 4.71, 11],
      ['demo-bd-gar-cumilla', 'demo-bd-u-gar-5', 'Cumilla Mainline Motors [DEMO]', 'cumilla-mainline-motors-demo', 'DEMO/SAMPLE regional garage in Kandirpar, Cumilla currently awaiting admin verification for highway breakdown support.', '+880 1800-220005', 'cumilla.garage.demo@partsbondhu.test', '19 Kandirpar Station Road, Cumilla-3500', 'Cumilla', 'Kandirpar', 'demo-bd-area-cumilla', 23.4607, 91.1809, '09:00 AM - 08:30 PM (Sat-Thu)', ['Diagnostic Bay', 'General Mechanical Service'], ['cars'], ['Toyota', 'Honda'], 'pending', 0.00, 0],
    ];

    for (const [id, ownerId, name, slug, desc, phone, email, addr, city, area, areaId, lat, lng, hours, fac, cats, brands, verStatus, rating, revCnt] of demoGarages) {
      await conn.query(
        `INSERT INTO garages (id, owner_user_id, name, slug, description, logo_url, cover_image_url, contact_phone, contact_email, address, city, area, service_area_id, latitude, longitude, opening_hours, facilities_json, supported_categories_json, supported_brands_json, verification_status, verified_at, is_active, rating, reviews_count)
         VALUES (?, ?, ?, ?, ?, 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1200&q=80', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'approved', NOW(), NULL), 1, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), city=VALUES(city), area=VALUES(area), latitude=VALUES(latitude), longitude=VALUES(longitude), verification_status=VALUES(verification_status), rating=VALUES(rating), reviews_count=VALUES(reviews_count)`,
        [id, ownerId, name, slug, desc, phone, email, addr, city, area, areaId, lat, lng, hours, JSON.stringify(fac), JSON.stringify(cats), JSON.stringify(brands), verStatus, verStatus, rating, revCnt]
      );
    }

    const demoGarageServices = [
      ['demo-bd-gsvc-01', 'demo-bd-gar-rahman', 'svc-engine-diag', 'cars', 'Computerized OBD-II Engine & Sensor Scan', 'Full live ECU error scan & freeze-frame diagnostic check (DEMO pricing).', 'fixed', 1200, 45],
      ['demo-bd-gsvc-02', 'demo-bd-gar-rahman', 'svc-periodic', 'cars', 'Toyota / Honda Oil & Filter Express Service', 'Engine oil drain, oil filter swap & 20-point safety check (DEMO pricing).', 'fixed', 950, 50],
      ['demo-bd-gsvc-03', 'demo-bd-gar-narsingdi', 'svc-brake-clutch', 'cars', 'Front & Rear Brake Pad & Rotor Calibration', 'Brake pad replacement, rotor thickness gauge & caliper pin grease (DEMO pricing).', 'starting_from', 1100, 60],
      ['demo-bd-gsvc-04', 'demo-bd-gar-carclinic', 'svc-ac-electrical', 'cars', 'Hybrid Inverter Coolant & AC Performance Service', 'Hybrid system scan, radiator bleed & AC pressure recharge check (DEMO pricing).', 'starting_from', 1800, 75],
      ['demo-bd-gsvc-05', 'demo-bd-gar-carclinic', 'svc-engine-diag', 'cars', 'EFI Ignition Coil & Spark Plug Tuning', 'Misfire oscilloscope test, coil check & iridium gap inspection (DEMO pricing).', 'fixed', 1400, 55],
      ['demo-bd-gsvc-06', 'demo-bd-gar-alamin', 'svc-ac-electrical', 'cars', 'Alternator Charging & Electrical Harness Diagnosis', 'Load-bank alternator output check & battery drain inspection (DEMO pricing).', 'fixed', 1000, 50],
      ['demo-bd-gsvc-07', 'demo-bd-gar-karim', 'svc-brake-clutch', 'cars', 'Clutch Plate & Pressure Assembly Overhaul', 'Full transmission drop, clutch disc replacement & release bearing lube (DEMO pricing).', 'starting_from', 3500, 180],
      ['demo-bd-gsvc-08', 'demo-bd-gar-bhaibhai', 'svc-suspension', 'cars', 'Shock Absorber, Lower Arm & Alignment Setup', 'Strut replacement & 4-wheel computerized toe/camber setup (DEMO pricing).', 'starting_from', 1600, 90],
      ['demo-bd-gsvc-09', 'demo-bd-gar-modern', 'svc-engine-diag', 'cars', 'SUV & Crossover Full Mechanical Inspection', 'Engine, brake disc, radiator & suspension pre-trip diagnostic report (DEMO pricing).', 'fixed', 1500, 60],
      ['demo-bd-gsvc-10', 'demo-bd-gar-uttara', 'svc-periodic', 'cars', 'Hybrid Sedan Periodic Tune-Up & Filter Replacement', 'Oil filter, air filter, throttle body clean & battery fan clean (DEMO pricing).', 'fixed', 1650, 70],
      ['demo-bd-gsvc-11', 'demo-bd-gar-gazipur', 'svc-engine-diag', 'cars', 'Highway Radiator Flush & Overheating Inspection', 'Coolant pressure test, fan relay check & thermostat diagnostic (DEMO pricing).', 'fixed', 1100, 50],
      ['demo-bd-gsvc-12', 'demo-bd-gar-gulistan', 'svc-brake-clutch', 'motorcycles', 'Motorcycle Chain, Sprocket & Brake Service', 'Chain tensioning, O-ring lube, brake pad/shoe swap & caliper clean (DEMO pricing).', 'fixed', 550, 40],
      ['demo-bd-gsvc-13', 'demo-bd-gar-gulistan', 'svc-periodic', 'cars', 'Express Sedan Engine Oil & 20-Point Check', 'Engine oil change, filter inspection, belt & fluid top-up (DEMO pricing).', 'starting_from', 900, 45],
      ['demo-bd-gsvc-14', 'demo-bd-gar-cumilla-hub', 'svc-ac-electrical', 'cars', 'AC Gas Recharge & Battery Charging Diagnostic', 'Alternator voltage load test, battery health & AC cooling check (DEMO pricing).', 'starting_from', 1350, 60],
      ['demo-bd-gsvc-15', 'demo-bd-gar-cumilla-hub', 'svc-roadside', 'cars', 'Dhaka-Chattogram Highway Breakdown Inspection', 'On-spot battery jumpstart, overheating check & safe tow advice (DEMO pricing).', 'fixed', 800, 45],
    ];
    for (const [id, gId, catId, mcId, name, desc, pType, price, mins] of demoGarageServices) {
      await conn.query(
        `INSERT INTO garage_services (id, garage_id, category_id, machine_category_id, service_name, description, pricing_type, price, estimated_duration_mins, is_available)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE service_name=VALUES(service_name), price=VALUES(price), is_available=1`,
        [id, gId, catId, mcId, name, desc, pType, price, mins]
      );
    }

    // -------------------------------------------------------------------------
    // 6. Demo Mechanics (All 8 Named Bangladeshi Mechanics + Skills & Schedules)
    // -------------------------------------------------------------------------
    const demoMechanics = [
      ['demo-bd-mech-rakib', 'demo-bd-u-mech-1', 'Md. Rakib Hossain', 'Senior Toyota & Honda Engine Specialist [DEMO]', 'DEMO/SAMPLE profile: 9 years servicing Axio, Premio & Allion engines and OBD-II diagnostics.', 9, '+880 1700-330001', 'Dhaka', 'Mohammadpur', 'demo-bd-area-mohammadpur', 23.7662, 90.3589, ['cars'], ['Toyota', 'Honda'], ['BITAC Automotive Diploma', 'OBD-II EFI Level-2'], 0, 'approved', 4.88, 22, 'demo-bd-gar-rahman', 'Lead Engine Technician'],
      ['demo-bd-mech-hasan', 'demo-bd-u-mech-2', 'Md. Hasan Mahmud', 'Hybrid & Japanese Sedan Diagnostics Expert [DEMO]', 'DEMO/SAMPLE profile: 11 years specializing in Toyota Hybrid, Honda Vezel & Grace fault resolution.', 11, '+880 1700-330002', 'Dhaka', 'Dhanmondi', 'demo-bd-area-dhanmondi', 23.7461, 90.3742, ['cars'], ['Toyota', 'Honda', 'Nissan'], ['Hybrid High-Voltage Certified', 'ECU Telemetry Specialist'], 0, 'approved', 4.94, 31, 'demo-bd-gar-carclinic', 'Master Hybrid Diagnostician'],
      ['demo-bd-mech-karim', 'demo-bd-u-mech-3', 'Abdul Karim', 'Senior Clutch, Transmission & Commercial Diesel Mechanic [DEMO]', 'DEMO/SAMPLE profile: 14 years handling clutch overhauls, Hiace drivetrains, and heavy gearboxes in Dholai Khal.', 14, '+880 1700-330003', 'Dhaka', 'Dholai Khal', 'area-dholairkhal', 23.7042, 90.4227, ['cars', 'commercial'], ['Toyota', 'Mitsubishi', 'Suzuki'], ['Master Drivetrain Certification'], 0, 'approved', 4.85, 27, 'demo-bd-gar-karim', 'Master Gearbox Specialist'],
      ['demo-bd-mech-sohel', 'demo-bd-u-mech-4', 'Md. Sohel Rana', 'Brake System, Suspension & Steering Technician [DEMO]', 'DEMO/SAMPLE profile: 7 years specializing in ABS brake pads, shock absorbers, and highway breakdown checks.', 7, '+880 1700-330004', 'Narsingdi', 'Velanagar', 'demo-bd-area-narsingdi', 23.9209, 90.7176, ['cars', 'commercial'], ['Toyota', 'Suzuki', 'Nissan'], ['ABS & Chassis Alignment Certified'], 0, 'approved', 4.74, 15, 'demo-bd-gar-narsingdi', 'Brake & Suspension Specialist'],
      ['demo-bd-mech-arif', 'demo-bd-u-mech-5', 'Arif Hossain', 'Auto-Electrical, Alternator & AC Technician [DEMO]', 'DEMO/SAMPLE profile: 8 years diagnosing Lancer/Corolla alternators, starter motors, and wiring harnesses.', 8, '+880 1700-330005', 'Narayanganj', 'Chashara', 'demo-bd-area-narayanganj', 23.6238, 90.4996, ['cars'], ['Mitsubishi', 'Toyota', 'Honda'], ['Auto-Electrical & AC Trade Cert'], 0, 'approved', 4.79, 18, 'demo-bd-gar-alamin', 'Lead Auto-Electrician'],
      ['demo-bd-mech-tanvir', 'demo-bd-u-mech-6', 'Md. Tanvir Ahmed', 'Cooling System, Radiator & Overhaul Specialist [DEMO]', 'DEMO/SAMPLE profile: 10 years repairing aluminum radiators, water pumps, and SUV thermal faults in Chattogram.', 10, '+880 1800-330006', 'Chattogram', 'Agrabad', 'area-ctg-agrabad', 22.3264, 91.8124, ['cars'], ['Nissan', 'Toyota', 'Honda'], ['Thermal & Cooling Specialist Cert'], 0, 'approved', 4.89, 25, 'demo-bd-gar-modern', 'Senior Engine & Cooling Tech'],
      ['demo-bd-mech-shakil', 'demo-bd-u-mech-7', 'Md. Shakil Ahmed', 'Mobile Roadside Mechanic & Express Maintenance [DEMO]', 'DEMO/SAMPLE profile: 6 years offering independent mobile jumpstarts, filter swaps, and sensor scans in Uttara & Airport Road.', 6, '+880 1700-330007', 'Dhaka', 'Uttara', 'area-uttara', 23.8728, 90.3984, ['cars', 'motorcycles'], ['Toyota', 'Honda', 'Yamaha'], ['Roadside Recovery Certified'], 1, 'approved', 4.76, 12, null, null],
      ['demo-bd-mech-mehedi', 'demo-bd-u-mech-8', 'Md. Mehedi Hasan', 'Steering Rack & Tyre Alignment Technician [DEMO]', 'DEMO/SAMPLE profile: 5 years experience in suspension bushings and wheel balancing (awaiting verification review).', 5, '+880 1700-330008', 'Dhaka', 'Jatrabari', 'demo-bd-area-jatrabari', 23.7104, 90.4348, ['cars'], ['Toyota', 'Suzuki'], ['Chassis Apprentice Certificate'], 0, 'pending', 0.00, 0, 'demo-bd-gar-bhaibhai', 'Suspension Technician'],
      ['demo-bd-mech-nazmul', 'demo-bd-u-mech-9', 'Md. Nazmul Islam', 'Motorcycle Brake, Chain & Periodic Specialist [DEMO]', 'DEMO/SAMPLE profile: 6 years servicing Yamaha, Bajaj & Honda motorcycles in Mirpur 10.', 6, '+880 1700-330009', 'Dhaka', 'Mirpur 10', 'area-mirpur', 23.8058, 90.3679, ['motorcycles'], ['Yamaha', 'Bajaj', 'Honda'], ['Motorcycle EFI & Brake Trade Cert'], 0, 'approved', 4.78, 14, 'gar-dhaka-01', 'Motorcycle Technician'],
      ['demo-bd-mech-faruk', 'demo-bd-u-mech-10', 'Md. Faruk Hossain', 'Commercial Diesel, Clutch & Gearbox Mechanic [DEMO]', 'DEMO/SAMPLE profile: 12 years handling clutch plates, manual gearboxes, and Hiace commercial maintenance near Gulistan.', 12, '+880 1700-330010', 'Dhaka', 'Gulistan', 'demo-bd-area-gulistan', 23.7259, 90.4119, ['cars', 'commercial'], ['Toyota', 'Tata', 'Mitsubishi'], ['Heavy Drivetrain Diploma'], 0, 'approved', 4.81, 19, 'demo-bd-gar-gulistan', 'Lead Drivetrain Mechanic'],
      ['demo-bd-mech-rubel', 'demo-bd-u-mech-11', 'Rubel Mia', 'Independent Bike Electrical & Chain Technician [DEMO]', 'DEMO/SAMPLE profile: 5 years mobile motorcycle spark plug, battery, carburetor & chain tuning in Gulistan & Motijheel.', 5, '+880 1700-330011', 'Dhaka', 'Gulistan', 'demo-bd-area-gulistan', 23.7248, 90.4132, ['motorcycles'], ['Bajaj', 'Yamaha', 'Suzuki', 'Honda'], ['2-Wheeler Electrical Certificate'], 1, 'approved', 4.67, 9, null, null],
      ['demo-bd-mech-sajib', 'demo-bd-u-mech-12', 'Md. Sajib Ahmed', 'Radiator, Cooling & Highway Engine Mechanic [DEMO]', 'DEMO/SAMPLE profile: 8 years diagnosing overheating engines, coolant leaks, and fan relays in Gazipur.', 8, '+880 1700-330012', 'Gazipur', 'Board Bazar', 'area-gazipur', 23.9462, 90.3821, ['cars', 'commercial'], ['Toyota', 'Suzuki', 'Tata'], ['Cooling & Diesel Maintenance Cert'], 0, 'approved', 4.73, 13, 'demo-bd-gar-gazipur', 'Engine & Cooling Specialist'],
      ['demo-bd-mech-imran', 'demo-bd-u-mech-13', 'Md. Imran Hossain', 'Sedan EFI, AC & Battery Charging Specialist [DEMO]', 'DEMO/SAMPLE profile: 7 years servicing car AC compressors, alternators & OBD-II fault scans in Kandirpar, Cumilla.', 7, '+880 1700-330013', 'Cumilla', 'Kandirpar', 'demo-bd-area-cumilla', 23.4618, 91.1846, ['cars', 'motorcycles'], ['Toyota', 'Honda', 'Suzuki'], ['Auto-AC & EFI Scan Cert'], 0, 'approved', 4.75, 11, 'demo-bd-gar-cumilla-hub', 'EFI & AC Technician'],
      ['demo-bd-mech-kamrul', 'demo-bd-u-mech-14', 'Kamrul Islam', 'Independent Motorcycle Suspension & Tyre Mechanic [DEMO]', 'DEMO/SAMPLE profile: 6 years handling fork seals, wheel balancing, brake shoes & tyre wear checks in Mohammadpur.', 6, '+880 1700-330014', 'Dhaka', 'Mohammadpur', 'demo-bd-area-mohammadpur', 23.7654, 90.3578, ['motorcycles'], ['Yamaha', 'Honda', 'Bajaj'], ['Chassis & Tyre Service Cert'], 1, 'approved', 4.69, 8, null, null],
      ['demo-bd-mech-babu', 'demo-bd-u-mech-15', 'Shahin Babu', 'ABS Brake Fluid, Caliper & Steering Technician [DEMO]', 'DEMO/SAMPLE profile: 9 years specializing in brake pad vibration, caliper overhaul, and steering rack noise in Dhanmondi.', 9, '+880 1700-330015', 'Dhaka', 'Dhanmondi', 'demo-bd-area-dhanmondi', 23.7470, 90.3755, ['cars'], ['Toyota', 'Honda', 'Nissan'], ['Brake Hydraulics & Alignment Cert'], 0, 'approved', 4.86, 17, 'demo-bd-gar-carclinic', 'Brake & Steering Specialist'],
      ['demo-bd-mech-javed', 'demo-bd-u-mech-16', 'Javed Ahmed', 'Auto-Electrical, Starter Motor & Alternator Tech [DEMO]', 'DEMO/SAMPLE profile: 8 years fixing dead batteries, weak headlights, starter relays & blown fuses in Narsingdi.', 8, '+880 1700-330016', 'Narsingdi', 'Velanagar', 'demo-bd-area-narsingdi', 23.9215, 90.7185, ['cars', 'commercial'], ['Toyota', 'Suzuki', 'Nissan'], ['Automotive Electrical Trade Cert'], 0, 'approved', 4.72, 10, 'demo-bd-gar-narsingdi', 'Auto-Electrical Specialist'],
    ];

    for (const [id, uId, name, headline, bio, exp, phone, city, area, areaId, lat, lng, cats, brands, quals, indep, verStatus, rating, revCnt, garId, roleTitle] of demoMechanics) {
      await conn.query(
        `INSERT INTO mechanics (id, user_id, full_name, profile_photo_url, headline, bio, experience_years, phone, city, area, service_area_id, latitude, longitude, supported_categories_json, supported_brands_json, qualifications_json, is_independent, is_available, verification_status, verified_at, rating, reviews_count)
         VALUES (?, ?, ?, 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, IF(? = 'approved', NOW(), NULL), ?, ?)
         ON DUPLICATE KEY UPDATE full_name=VALUES(full_name), headline=VALUES(headline), bio=VALUES(bio), city=VALUES(city), area=VALUES(area), verification_status=VALUES(verification_status), rating=VALUES(rating), reviews_count=VALUES(reviews_count)`,
        [id, uId, name, headline, bio, exp, phone, city, area, areaId, lat, lng, JSON.stringify(cats), JSON.stringify(brands), JSON.stringify(quals), indep, verStatus, verStatus, rating, revCnt]
      );

      const skillCatId =
        /brake|clutch|chain|gearbox/i.test(headline) ? 'svc-brake-clutch'
          : /electrical|alternator|starter|ac\b/i.test(headline) ? 'svc-ac-electrical'
          : /suspension|tyre|steering|alignment/i.test(headline) ? 'svc-suspension'
          : /roadside/i.test(headline) ? 'svc-roadside'
          : /periodic|maintenance/i.test(headline) ? 'svc-periodic'
          : 'svc-engine-diag';
      const baseFee = indep ? 600 : 1000;
      await conn.query(
        `INSERT INTO mechanic_skills (id, mechanic_id, category_id, skill_name, proficiency_level, years_experience, pricing_type, base_fee)
         VALUES (?, ?, ?, ?, 'senior', ?, 'fixed', ?)
         ON DUPLICATE KEY UPDATE category_id=VALUES(category_id), skill_name=VALUES(skill_name), years_experience=VALUES(years_experience), base_fee=VALUES(base_fee)`,
        [`demo-bd-ms-${id.replace('demo-bd-mech-', '')}`, id, skillCatId, headline.replace(' [DEMO]', ''), exp, baseFee]
      );

      for (const day of [0, 1, 2, 3, 4, 6]) {
        await conn.query(
          `INSERT INTO mechanic_availability (mechanic_id, day_of_week, start_time, end_time, is_available)
           VALUES (?, ?, '09:00:00', '20:00:00', 1)
           ON DUPLICATE KEY UPDATE is_available=1`,
          [id, day]
        );
      }

      if (garId) {
        await conn.query(
          `INSERT INTO garage_mechanic_memberships (id, garage_id, mechanic_id, invited_by_user_id, role_title, status, invitation_note, responded_at)
           VALUES (?, ?, ?, 'demo-bd-u-gar-1', ?, 'active', 'DEMO/SAMPLE workshop roster assignment.', NOW())
           ON DUPLICATE KEY UPDATE role_title=VALUES(role_title), status='active'`,
          [`demo-bd-gmm-${id.replace('demo-bd-mech-', '')}`, garId, id, roleTitle]
        );
      }
    }

    // -------------------------------------------------------------------------
    // 7. Diverse Automotive Spare Parts Catalog (All 10 Categories + Compatibility)
    // -------------------------------------------------------------------------
    const demoProducts = [
      {
        id: 'demo-bd-prod-01', userId: 'demo-bd-u-merch-1', merchantId: 'demo-bd-shop-rahman',
        mc: 'cars', brandId: 'cars_toyota', sub: 'filters_lubricants', model: 'Axio',
        name: 'Toyota Axio Engine Oil Filter (DEMO)', nameBn: 'টয়োটা এক্সিও ইঞ্জিন অয়েল ফিল্টার (ডেমো)',
        sku: 'DEMO-SKU-AXIO-OF01', partNum: '90915-YZZF2-DEMO', cond: 'new', price: 680, orig: 820, stock: 48,
        img: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: High-efficiency pleated spin-on oil filter suited for 1NZ-FE / 1NR-FE Toyota Corolla Axio engines.',
        specs: { 'Compatibility Note': 'DEMO sample spec', 'Filter Media': 'Multi-layer synthetic cellulose', 'Warranty': '30-Day Fitment Demo Guarantee' },
        compat: [['Toyota', 'Axio', 2012, 2020, 'Fits 1.5L NZE161 / NKE165 Sedan'], ['Toyota', 'Corolla', 2010, 2020, '1NZ-FE & 1ZR-FE variants']],
      },
      {
        id: 'demo-bd-prod-02', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_toyota', sub: 'braking', model: 'Corolla',
        name: 'Toyota Corolla Brake Pad Set (Front Ceramic DEMO)', nameBn: 'টয়োটা করোলা ফ্রন্ট ব্রেক প্যাড সেট (ডেমো)',
        sku: 'DEMO-SKU-COR-BP02', partNum: '04465-12610-DEMO', cond: 'new', price: 3450, orig: 3900, stock: 26,
        img: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Low-dust ceramic front disc brake pads engineered for Dhaka stop-and-go city traffic.',
        specs: { 'Axle Position': 'Front Disc Pair (4 Pads)', 'Compound': 'Low-Noise Ceramic', 'Warranty': '6 Months / 10,000 km Demo Warranty' },
        compat: [['Toyota', 'Corolla', 2010, 2021, 'Direct OEM caliper fitment'], ['Toyota', 'Axio', 2012, 2020, 'E160/E140 1.5L trims']],
      },
      {
        id: 'demo-bd-prod-03', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_honda', sub: 'filters_lubricants', model: 'Civic',
        name: 'Honda Civic Air Filter Element (DEMO)', nameBn: 'হোন্ডা সিভিক এয়ার ফিল্টার (ডেমো)',
        sku: 'DEMO-SKU-CIV-AF03', partNum: '17220-R1A-DEMO', cond: 'new', price: 1450, orig: 1700, stock: 31,
        img: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Dust-trap engine intake air filter built for humid and dusty Bangladeshi highway conditions.',
        specs: { 'Filtration Rating': '99.2% Fine Dust Trap', 'Seal Frame': 'Molded Silicone Rim', 'Warranty': '30-Day Fitment Demo Guarantee' },
        compat: [['Honda', 'Civic', 2012, 2022, '1.8L i-VTEC & 1.5L Turbo variants']],
      },
      {
        id: 'demo-bd-prod-04', userId: 'demo-bd-u-merch-1', merchantId: 'demo-bd-shop-rahman',
        mc: 'cars', brandId: 'cars_toyota', sub: 'engine', model: 'Premio',
        name: 'Toyota Premio Spark Plug Iridium Set (4 Pcs DEMO)', nameBn: 'টয়োটা প্রিমিও ইরিডিয়াম স্পার্ক প্লাগ (ডেমো)',
        sku: 'DEMO-SKU-PRE-SP04', partNum: '90919-01253-DEMO', cond: 'new', price: 4200, orig: 4800, stock: 19,
        img: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Fine-wire iridium-tip spark plugs improving cold starts and fuel economy in Toyota Premio 1.5L/1.8L.',
        specs: { 'Electrode': '0.6mm Iridium Tip', 'Pack Size': '4 Spark Plugs', 'Warranty': '3 Months Ignition Demo Warranty' },
        compat: [['Toyota', 'Premio', 2011, 2020, 'NZT260 / ZRT260 Engine'], ['Toyota', 'Allion', 2011, 2020, 'Same 1NZ / 2ZR Block']],
      },
      {
        id: 'demo-bd-prod-05', userId: 'demo-bd-u-merch-4', merchantId: 'demo-bd-shop-alamin',
        mc: 'cars', brandId: 'cars_nissan', sub: 'braking', model: 'X-Trail',
        name: 'Nissan X-Trail Brake Disc (Ventilated Rotor Pair DEMO)', nameBn: 'নিসান এক্স-ট্রেইল ভেন্টিলেটেড ব্রেক ডিস্ক (ডেমো)',
        sku: 'DEMO-SKU-XTR-BD05', partNum: '40206-4BA0A-DEMO', cond: 'new', price: 8900, orig: 9800, stock: 12,
        img: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: High-carbon ventilated front brake rotors for Nissan X-Trail T32 SUVs.',
        specs: { 'Diameter': '296mm Ventilated', 'Finish': 'Anti-Corrosion Coated Hat', 'Warranty': '6 Months Demo Warranty' },
        compat: [['Nissan', 'X-Trail', 2014, 2021, 'T32 2WD & Hybrid 4WD']],
      },
      {
        id: 'demo-bd-prod-06', userId: 'demo-bd-u-merch-2', merchantId: 'demo-bd-shop-karim',
        mc: 'cars', brandId: 'cars_suzuki', sub: 'transmission', model: 'Swift',
        name: 'Suzuki Swift Clutch Plate & Pressure Assembly (DEMO)', nameBn: 'সুজুকি সুইফট ক্লাচ প্লেট ও প্রেশার সেট (ডেমো)',
        sku: 'DEMO-SKU-SWF-CP06', partNum: '22400-71L00-DEMO', cond: 'new', price: 7600, orig: 8400, stock: 14,
        img: 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Balanced diaphragm clutch cover and friction disc assembly for Suzuki Swift.',
        specs: { 'Spline Teeth': '20-Tooth Hub', 'Kit Contents': 'Friction Disc + Cover', 'Warranty': '90-Day Fitment Demo Warranty' },
        compat: [['Suzuki', 'Swift', 2013, 2022, 'K12M / K12B Manual Gearbox']],
      },
      {
        id: 'demo-bd-prod-07', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_toyota', sub: 'cooling', model: 'Allion',
        name: 'Toyota Allion Radiator (Aluminum Core DEMO)', nameBn: 'টয়োটা অ্যালিয়ন অ্যালুমিনিয়াম রেডিয়েটর (ডেমো)',
        sku: 'DEMO-SKU-ALL-RD07', partNum: '16400-21270-DEMO', cond: 'new', price: 14500, orig: 16200, stock: 9,
        img: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Brazed aluminum cooling radiator designed for peak Dhaka summer congestion thermal load.',
        specs: { 'Core Thickness': '26mm Dual-Row Aluminum', 'Transmission Cooler': 'Integrated ATF Line', 'Warranty': '6 Months Leak-Free Demo Warranty' },
        compat: [['Toyota', 'Allion', 2010, 2020, 'NZT260 / ZRT260'], ['Toyota', 'Premio', 2010, 2020, 'Direct OEM Mounting Brackets']],
      },
      {
        id: 'demo-bd-prod-08', userId: 'demo-bd-u-merch-4', merchantId: 'demo-bd-shop-alamin',
        mc: 'cars', brandId: 'cars_honda', sub: 'suspension', model: 'Vezel',
        name: 'Honda Vezel Shock Absorber (Front Gas Strut Pair DEMO)', nameBn: 'হোন্ডা ভেজেল শক অ্যাবজরবার পেয়ার (ডেমো)',
        sku: 'DEMO-SKU-VEZ-SA08', partNum: '51611-T7A-DEMO', cond: 'new', price: 16800, orig: 18500, stock: 8,
        img: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Nitrogen gas-pressurized front suspension struts damping rough urban potholes.',
        specs: { 'Type': 'Twin-Tube Gas Strut (L+R)', 'Mounting': 'Factory Top-Hat Compatible', 'Warranty': '6 Months Seal Demo Warranty' },
        compat: [['Honda', 'Vezel', 2014, 2021, 'RU1 / RU3 Hybrid Crossovers']],
      },
      {
        id: 'demo-bd-prod-09', userId: 'demo-bd-u-merch-5', merchantId: 'demo-bd-shop-brothers',
        mc: 'cars', brandId: 'cars_toyota', sub: 'filters_lubricants', model: 'Hiace',
        name: 'Toyota Hiace Fuel Filter & Water Separator (DEMO)', nameBn: 'টয়োটা হাইয়েস ফুয়েল ফিল্টার অ্যাসেম্বলি (ডেমো)',
        sku: 'DEMO-SKU-HIA-FF09', partNum: '23390-0L041-DEMO', cond: 'new', price: 2150, orig: 2500, stock: 22,
        img: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Heavy-duty diesel/petrol fuel filtration cartridge protecting Hiace injectors on long highway routes.',
        specs: { 'Micron Rating': '5-Micron Water Separating', 'Housing Fit': 'Standard Hiace 200-Series', 'Warranty': '30-Day Fitment Demo Guarantee' },
        compat: [['Toyota', 'Hiace', 2010, 2023, '1KD / 2KD / 2TR Commercial Microbus']],
      },
      {
        id: 'demo-bd-prod-10', userId: 'demo-bd-u-merch-2', merchantId: 'demo-bd-shop-karim',
        mc: 'cars', brandId: 'cars_mitsubishi', sub: 'electrical', model: 'Lancer',
        name: 'Mitsubishi Lancer Alternator (12V 90A DEMO)', nameBn: 'মিতসুবিশি ল্যান্সার অল্টারনেটর ১২ ভোল্ট (ডেমো)',
        sku: 'DEMO-SKU-LAN-AL10', partNum: '1800A053-DEMO', cond: 'new', price: 13200, orig: 14900, stock: 7,
        img: 'https://images.unsplash.com/photo-1592878904946-b3cd8ae243d0?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Bench-tested 90-Amp automotive alternator with integrated voltage regulator and 6-rib pulley.',
        specs: { 'Output': '12V / 90 Amps', 'Pulley': '6PK Serpentine', 'Warranty': '6 Months Charging Demo Warranty' },
        compat: [['Mitsubishi', 'Lancer', 2008, 2017, 'EX 1.5L / 1.8L Sedan']],
      },
      {
        id: 'demo-bd-prod-11', userId: 'demo-bd-u-merch-1', merchantId: 'demo-bd-shop-rahman',
        mc: 'cars', brandId: 'cars_toyota', sub: 'engine', model: 'Axio',
        name: 'Toyota Axio Piston & Timing Chain Kit (Low Stock DEMO)', nameBn: 'টয়োটা এক্সিও পিস্টন ও টাইমিং চেইন কিট (ডেমো)',
        sku: 'DEMO-SKU-AXIO-EN11', partNum: '13506-21040-DEMO', cond: 'new', price: 11500, orig: 13000, stock: 3,
        img: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE low-stock item: Complete timing chain, tensioner, and piston ring overhaul kit for 1NZ-FE engines.',
        specs: { 'Low Stock Sample': '3 Sets Left', 'Engine Code': '1NZ-FE', 'Warranty': '6 Months Workshop Fitment Demo' },
        compat: [['Toyota', 'Axio', 2012, 2020, '1NZ-FE Petrol']],
      },
      {
        id: 'demo-bd-prod-12', userId: 'demo-bd-u-merch-4', merchantId: 'demo-bd-shop-alamin',
        mc: 'cars', brandId: 'cars_honda', sub: 'braking', model: 'Grace',
        name: 'Honda Grace Brake Caliper & Pad Assembly (DEMO)', nameBn: 'হোন্ডা গ্রেস ব্রেক ক্যালিপার ও প্যাড (ডেমো)',
        sku: 'DEMO-SKU-GRA-BR12', partNum: '45018-T9A-DEMO', cond: 'new', price: 6400, orig: 7200, stock: 15,
        img: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Reconditioned/tested front brake caliper bracket and pad set for Honda Grace Hybrid.',
        specs: { 'System': 'ABS Regenerative Brake Compatible', 'Warranty': '90-Day Demo Warranty' },
        compat: [['Honda', 'Grace', 2014, 2021, 'GM4 Hybrid Sedan']],
      },
      {
        id: 'demo-bd-prod-13', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_toyota', sub: 'suspension', model: 'Premio',
        name: 'Toyota Premio Lower Control Arm & Ball Joint (DEMO)', nameBn: 'টয়োটা প্রিমিও লোয়ার কন্ট্রোল আর্ম (ডেমো)',
        sku: 'DEMO-SKU-PRE-SU13', partNum: '48069-20380-DEMO', cond: 'new', price: 5800, orig: 6500, stock: 11,
        img: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Forged front lower wishbone control arm with pre-pressed heavy-duty rubber bushings.',
        specs: { 'Side': 'Front Left / Right Pair Option', 'Warranty': '6 Months Bushing Demo Warranty' },
        compat: [['Toyota', 'Premio', 2008, 2021, 'T260 Series'], ['Toyota', 'Allion', 2008, 2021, 'T260 Series']],
      },
      {
        id: 'demo-bd-prod-14', userId: 'demo-bd-u-merch-1', merchantId: 'demo-bd-shop-rahman',
        mc: 'cars', brandId: 'cars_toyota', sub: 'electrical', model: 'Axio',
        name: 'Toyota Corolla Axio ECU Ignition Coil Pack (DEMO)', nameBn: 'টয়োটা এক্সিও ইগনিশন কয়েল প্যাক (ডেমো)',
        sku: 'DEMO-SKU-AXIO-EL14', partNum: '90919-02265-DEMO', cond: 'new', price: 3650, orig: 4100, stock: 24,
        img: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Direct coil-on-plug ignition unit solving engine misfire & hesitation.',
        specs: { 'Connector': '4-Pin OEM Plug', 'Warranty': '6 Months Coil Demo Warranty' },
        compat: [['Toyota', 'Axio', 2012, 2020, '1NZ-FE / 1NR-FE'], ['Toyota', 'Corolla', 2012, 2021, 'Direct Coil Fit']],
      },
      {
        id: 'demo-bd-prod-15', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_honda', sub: 'cooling', model: 'Civic',
        name: 'Honda Civic Thermostat & Water Pump Kit (DEMO)', nameBn: 'হোন্ডা সিভিক থার্মোস্ট্যাট ও ওয়াটার পাম্প (ডেমো)',
        sku: 'DEMO-SKU-CIV-CO15', partNum: '19200-RNA-DEMO', cond: 'new', price: 5400, orig: 6100, stock: 10,
        img: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Die-cast water pump impeller & 78°C thermostat valve kit preventing overheating.',
        specs: { 'Opening Temp': '78°C', 'Gasket': 'Included EPDM Seal', 'Warranty': '6 Months Demo Warranty' },
        compat: [['Honda', 'Civic', 2008, 2020, 'R18A / R20A Engine'], ['Honda', 'Grace', 2014, 2021, 'Hybrid Aux Pump Fit']],
      },
      {
        id: 'demo-bd-prod-16', userId: 'demo-bd-u-merch-2', merchantId: 'demo-bd-shop-karim',
        mc: 'cars', brandId: 'cars_toyota', sub: 'transmission', model: 'Hiace',
        name: 'Toyota Hiace Heavy-Duty Clutch Release Bearing (DEMO)', nameBn: 'টয়োটা হাইয়েস ক্লাচ রিলিজ বিয়ারিং (ডেমো)',
        sku: 'DEMO-SKU-HIA-TR16', partNum: '31230-26070-DEMO', cond: 'new', price: 2950, orig: 3300, stock: 18,
        img: 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: High-load sealed clutch thrust bearing engineered for commercial Hiace vans.',
        specs: { 'Bearing Type': 'Self-Centering Sealed Ball', 'Warranty': '90-Day Commercial Demo' },
        compat: [['Toyota', 'Hiace', 2008, 2023, '2KD / 2TR Manual']],
      },
      {
        id: 'demo-bd-prod-17', userId: 'demo-bd-u-merch-2', merchantId: 'demo-bd-shop-karim',
        mc: 'cars', brandId: 'cars_toyota', sub: 'body_chassis', model: 'Premio',
        name: 'Toyota Premio Front Grille & Chrome Moulding (Grade-A DEMO)', nameBn: 'টয়োটা প্রিমিও ফ্রন্ট গ্রিল (রিকন্ডিশন ডেমো)',
        sku: 'DEMO-SKU-PRE-BD17', partNum: '53101-20550-DEMO', cond: 'used', price: 7200, orig: 9500, stock: 4,
        img: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE Grade-A Dholai Khal pull: Intact clips, zero cracks, inspected OEM chrome finish.',
        specs: { 'Condition': 'Grade-A Reconditioned Pull', 'Inspection': 'All Mounting Tabs Intact' },
        compat: [['Toyota', 'Premio', 2016, 2021, 'Facelift Front Bumper Spec']],
      },
      {
        id: 'demo-bd-prod-18', userId: 'demo-bd-u-merch-4', merchantId: 'demo-bd-shop-alamin',
        mc: 'cars', brandId: 'cars_honda', sub: 'body_chassis', model: 'Vezel',
        name: 'Honda Vezel LED Headlight Assembly (Out of Stock DEMO)', nameBn: 'হোন্ডা ভেজেল এলইডি হেডলাইট (স্টক শেষ ডেমো)',
        sku: 'DEMO-SKU-VEZ-BD18', partNum: '33100-T7A-DEMO', cond: 'used', price: 18500, orig: 23000, stock: 0,
        img: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE out-of-stock test item: Demonstrates proper Out-of-Stock UI handling & checkout protection.',
        specs: { 'Side': 'Right Headlight Assembly', 'Stock State': '0 pcs (Out of Stock Sample)' },
        compat: [['Honda', 'Vezel', 2014, 2020, 'RS / Z Hybrid LED Trim']],
      },
      {
        id: 'demo-bd-prod-19', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_toyota', sub: 'interior', model: 'Axio',
        name: 'Toyota Axio 3D All-Weather Cabin Floor Mat Set (DEMO)', nameBn: 'টয়োটা এক্সিও ৩ডি ফ্লোর ম্যাট সেট (ডেমো)',
        sku: 'DEMO-SKU-AXIO-IN19', partNum: 'PZ49K-160-DEMO', cond: 'new', price: 3200, orig: 3800, stock: 29,
        img: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Laser-measured waterproof TPE cabin mats catching monsoon mud and sand.',
        specs: { 'Pieces': '4-Piece Front & Rear Set', 'Material': 'Odorless TPE' },
        compat: [['Toyota', 'Axio', 2012, 2020, 'RHD Bangladesh Sedan Floor'], ['Toyota', 'Corolla', 2012, 2020, 'Fielder / Axio Cabin']],
      },
      {
        id: 'demo-bd-prod-20', userId: 'demo-bd-u-merch-3', merchantId: 'demo-bd-shop-dhaka',
        mc: 'cars', brandId: 'cars_honda', sub: 'interior', model: 'Civic',
        name: 'Honda Civic Genuine Leather Steering & Console Cover (DEMO)', nameBn: 'হোন্ডা সিভিক লেদার স্টিয়ারিং কভার (ডেমো)',
        sku: 'DEMO-SKU-CIV-IN20', partNum: '08U98-TBA-DEMO', cond: 'new', price: 2400, orig: 2850, stock: 16,
        img: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Breathable perforated micro-leather grip wrap with Motorsport red stitch.',
        specs: { 'Diameter': '37–38cm Standard Civic Wheel', 'Material': 'Microfiber Leather' },
        compat: [['Honda', 'Civic', 2012, 2023, 'FB / FC / FE Models'], ['Honda', 'Grace', 2014, 2021, 'Standard Wheel']],
      },
      {
        id: 'demo-bd-prod-21', userId: 'demo-bd-u-merch-5', merchantId: 'demo-bd-shop-brothers',
        mc: 'cars', brandId: 'cars_toyota', sub: 'tyres_wheels', model: 'Axio',
        name: '195/65R15 All-Season Sedan Radial Tyre (Single DEMO)', nameBn: '১৯৫/৬৫আর১৫ অল-সিজন সেডান রেডিয়াল টায়ার (ডেমো)',
        sku: 'DEMO-SKU-AXIO-TW21', partNum: 'TYR-195-65R15-DEMO', cond: 'new', price: 7800, orig: 8600, stock: 20,
        img: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: Wet-grip asymmetric tread sedan tyre sized for Toyota Axio, Allion, Premio, and Corolla.',
        specs: { 'Size': '195/65R15 91H', 'Load Index': '615 kg', 'Warranty': '1 Year Manufacturing Demo' },
        compat: [['Toyota', 'Axio', 2010, 2022, '15-inch OEM Wheel'], ['Toyota', 'Premio', 2010, 2022, '195/65R15 Spec'], ['Toyota', 'Allion', 2010, 2022, '195/65R15 Spec']],
      },
      {
        id: 'demo-bd-prod-22', userId: 'demo-bd-u-merch-5', merchantId: 'demo-bd-shop-brothers',
        mc: 'cars', brandId: 'cars_nissan', sub: 'tyres_wheels', model: 'X-Trail',
        name: 'Nissan X-Trail 17-Inch Alloy Wheel & Hub Bearing Kit (DEMO)', nameBn: 'নিসান এক্স-ট্রেইল অ্যালয় রিম ও হাব বিয়ারিং (ডেমো)',
        sku: 'DEMO-SKU-XTR-TW22', partNum: '40300-4BA0A-DEMO', cond: 'new', price: 19500, orig: 21500, stock: 6,
        img: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
        desc: 'DEMO/SAMPLE listing: 5x114.3 PCD alloy wheel rim bundled with ABS tone-ring front hub bearing.',
        specs: { 'PCD': '5×114.3', 'Size': '17×7J', 'Warranty': '6 Months Demo Warranty' },
        compat: [['Nissan', 'X-Trail', 2013, 2022, 'T32 5-Lug Pattern']],
      },
    ];

    for (const p of demoProducts) {
      await conn.query(
        `INSERT INTO products
          (id, seller_user_id, merchant_id, machine_category_id, brand_id, product_category_id, primary_model, name, name_bn, part_number, condition_type, price, original_price, description, specifications_json, rating, reviews_count, is_featured, is_popular, status, approval_status, listing_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.80, 14, 1, 1, 'active', 'approved', 'merchant')
         ON DUPLICATE KEY UPDATE name=VALUES(name), name_bn=VALUES(name_bn), product_category_id=VALUES(product_category_id), price=VALUES(price), original_price=VALUES(original_price), description=VALUES(description), specifications_json=VALUES(specifications_json), status='active', approval_status='approved'`,
        [p.id, p.userId, p.merchantId, p.mc, p.brandId, p.sub, p.model, p.name, p.nameBn, p.partNum, p.cond, p.price, p.orig, p.desc, JSON.stringify(p.specs)]
      );

      await conn.query('DELETE FROM product_images WHERE product_id = ?', [p.id]);
      await conn.query(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, 1, 0)',
        [p.id, p.img]
      );

      await conn.query('DELETE FROM product_compatibility WHERE product_id = ?', [p.id]);
      for (const [bName, mName, yf, yt, fNote] of p.compat) {
        await conn.query(
          `INSERT INTO product_compatibility (product_id, brand_name, model_name, year_from, year_to, fitment_notes, is_verified)
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [p.id, bName, mName, yf, yt, fNote]
        );
      }

      await conn.query(
        `INSERT INTO inventory (product_id, sku, stock_quantity, low_stock_threshold, in_stock, warehouse_location)
         VALUES (?, ?, ?, 5, IF(? > 0, 1, 0), 'Bangladesh Demo Hub')
         ON DUPLICATE KEY UPDATE stock_quantity=VALUES(stock_quantity), in_stock=VALUES(in_stock)`,
        [p.id, p.sku, p.stock, p.stock]
      );
    }

    // Add 1 pending approval product so Admin & Super Admin approval queues showcase live moderation
    await conn.query(
      `INSERT INTO products
        (id, seller_user_id, merchant_id, machine_category_id, brand_id, product_category_id, primary_model, name, name_bn, part_number, condition_type, price, original_price, description, specifications_json, rating, reviews_count, is_featured, is_popular, status, approval_status, listing_type)
       VALUES ('demo-bd-prod-pending', 'demo-bd-u-merch-5', 'demo-bd-shop-brothers', 'cars', 'cars_toyota', 'electrical', 'Hiace', 'Toyota Hiace Dual Relay Horn Kit (Pending Approval DEMO)', 'টয়োটা হাইয়েস ডুয়াল হর্ন কিট (অনুমোদনের অপেক্ষায়)', '86510-26100-DEMO', 'new', 1850, 2100, 'DEMO/SAMPLE product pending admin verification.', '{"Approval":"Pending Demo"}', 0.00, 0, 0, 0, 'active', 'pending', 'merchant')
       ON DUPLICATE KEY UPDATE approval_status='pending'`
    );
    await conn.query(
      `INSERT INTO inventory (product_id, sku, stock_quantity, low_stock_threshold, in_stock, warehouse_location)
       VALUES ('demo-bd-prod-pending', 'DEMO-SKU-HIA-PND', 15, 5, 1, 'Gazipur Hub')
       ON DUPLICATE KEY UPDATE stock_quantity=15, in_stock=1`
    );

    // -------------------------------------------------------------------------
    // 8. Demo Customers' Vehicles (All 10 Popular Bangladesh Car Models)
    // -------------------------------------------------------------------------
    const demoVehicles = [
      ['demo-bd-veh-01', 'demo-bd-u-cust-1', 'cars', 'cars_toyota', 'Toyota', 'Axio', 2016, 'DEMO-DHK-GA-31-1001', 'hybrid', 68500, 1],
      ['demo-bd-veh-02', 'demo-bd-u-cust-1', 'cars', 'cars_toyota', 'Toyota', 'Corolla', 2018, 'DEMO-DHK-GA-35-1002', 'petrol', 51200, 0],
      ['demo-bd-veh-03', 'demo-bd-u-cust-2', 'cars', 'cars_toyota', 'Toyota', 'Premio', 2019, 'DEMO-DHK-GA-41-2001', 'octane', 42800, 1],
      ['demo-bd-veh-04', 'demo-bd-u-cust-2', 'cars', 'cars_honda', 'Honda', 'Vezel', 2017, 'DEMO-DHK-GHA-15-2002', 'hybrid', 59100, 0],
      ['demo-bd-veh-05', 'demo-bd-u-cust-3', 'cars', 'cars_toyota', 'Toyota', 'Allion', 2015, 'DEMO-DHK-GA-29-3001', 'octane', 74300, 1],
      ['demo-bd-veh-06', 'demo-bd-u-cust-3', 'cars', 'cars_suzuki', 'Suzuki', 'Swift', 2019, 'DEMO-NRG-GA-11-3002', 'petrol', 38400, 0],
      ['demo-bd-veh-07', 'demo-bd-u-cust-4', 'cars', 'cars_nissan', 'Nissan', 'X-Trail', 2018, 'DEMO-CTG-GHA-13-4001', 'hybrid', 61000, 1],
      ['demo-bd-veh-08', 'demo-bd-u-cust-4', 'cars', 'cars_honda', 'Honda', 'Civic', 2020, 'DEMO-CTG-GA-19-4002', 'petrol', 31500, 0],
      ['demo-bd-veh-09', 'demo-bd-u-cust-5', 'cars', 'cars_honda', 'Honda', 'Grace', 2017, 'DEMO-CUM-GA-12-5001', 'hybrid', 64900, 1],
      ['demo-bd-veh-10', 'demo-bd-u-cust-5', 'cars', 'cars_toyota', 'Toyota', 'Hiace', 2019, 'DEMO-DHK-CHA-54-5002', 'diesel', 98200, 0],
    ];
    for (const [id, uId, mc, bId, bName, mName, yr, reg, fuel, km, isDef] of demoVehicles) {
      await conn.query(
        `INSERT INTO customer_vehicles (id, user_id, machine_category_id, brand_id, brand_name, model_name, vehicle_year, registration_no, fuel_type, mileage_km, notes, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DEMO/SAMPLE registered vehicle', ?)
         ON DUPLICATE KEY UPDATE model_name=VALUES(model_name), registration_no=VALUES(registration_no), mileage_km=VALUES(mileage_km)`,
        [id, uId, mc, bId, bName, mName, yr, reg, fuel, km, isDef]
      );
    }

    // -------------------------------------------------------------------------
    // 9. Connected Phase 5 & Phase 6 Bookings -> Job Cards -> Estimates -> Invoices -> Warranties
    // -------------------------------------------------------------------------
    // Booking 1: Pending request in Narsingdi
    await conn.query(
      `INSERT INTO service_bookings
        (id, booking_code, customer_user_id, provider_type, garage_id, garage_service_id, service_name_snapshot, pricing_type_snapshot, quoted_price, customer_vehicle_id, vehicle_type, vehicle_brand, vehicle_model, vehicle_year, vehicle_reg_no, problem_description, service_location, preferred_date, preferred_time_slot, scheduled_date, scheduled_time_slot, status)
       VALUES
        ('demo-bd-bk-01', 'PB-BD-BK201', 'demo-bd-u-cust-3', 'garage', 'demo-bd-gar-narsingdi', 'demo-bd-gsvc-03', 'Front & Rear Brake Pad & Rotor Calibration', 'starting_from', 1100, 'demo-bd-veh-06', 'cars', 'Suzuki', 'Swift', 2019, 'DEMO-NRG-GA-11-3002', 'DEMO: Slight squeaking sound during highway braking near Narsingdi.', 'Velanagar, Narsingdi', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '11:00-13:00', NULL, NULL, 'pending')
       ON DUPLICATE KEY UPDATE status='pending'`
    );

    // Booking 2: Customer-Initiated Reschedule Request workflow showcase (with history trail)
    await conn.query(
      `INSERT INTO service_bookings
        (id, booking_code, customer_user_id, provider_type, garage_id, assigned_mechanic_id, garage_service_id, service_name_snapshot, pricing_type_snapshot, quoted_price, customer_vehicle_id, vehicle_type, vehicle_brand, vehicle_model, vehicle_year, vehicle_reg_no, problem_description, service_location, preferred_date, preferred_time_slot, proposed_date, proposed_time_slot, scheduled_date, scheduled_time_slot, status)
       VALUES
        ('demo-bd-bk-02', 'PB-BD-BK202', 'demo-bd-u-cust-2', 'garage', 'demo-bd-gar-carclinic', 'demo-bd-mech-hasan', 'demo-bd-gsvc-04', 'Hybrid Inverter Coolant & AC Performance Service', 'starting_from', 1800, 'demo-bd-veh-04', 'cars', 'Honda', 'Vezel', 2017, 'DEMO-DHK-GHA-15-2002', 'DEMO: Hybrid battery fan noise & weak cabin AC cooling in traffic.', 'Dhanmondi, Dhaka', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:00 AM', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '03:00 PM', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:00 AM', 'reschedule_requested')
       ON DUPLICATE KEY UPDATE status='reschedule_requested', preferred_time_slot='11:00 AM', proposed_date=DATE_ADD(CURDATE(), INTERVAL 3 DAY), proposed_time_slot='03:00 PM', scheduled_date=DATE_ADD(CURDATE(), INTERVAL 1 DAY), scheduled_time_slot='11:00 AM'`
    );
    await conn.query('DELETE FROM service_booking_status_history WHERE booking_id = ?', ['demo-bd-bk-02']);
    await conn.query(
      `INSERT INTO service_booking_status_history (booking_id, from_status, to_status, actor_user_id, actor_role, note)
       VALUES
        ('demo-bd-bk-02', NULL, 'pending', 'demo-bd-u-cust-2', 'customer', 'Initial booking submitted for Dhanmondi bay.'),
        ('demo-bd-bk-02', 'pending', 'confirmed', 'demo-bd-u-gar-3', 'garage_owner', 'Bay & hybrid scanner confirmed.'),
        ('demo-bd-bk-02', 'confirmed', 'reschedule_requested', 'demo-bd-u-cust-2', 'customer', 'Office schedule shifted; requesting afternoon slot instead.')`
    );

    // Booking 3 -> Active Digital Job Card (Estimate Pending Customer Approval)
    await conn.query(
      `INSERT INTO service_bookings
        (id, booking_code, customer_user_id, provider_type, garage_id, assigned_mechanic_id, garage_service_id, service_name_snapshot, pricing_type_snapshot, quoted_price, customer_vehicle_id, vehicle_type, vehicle_brand, vehicle_model, vehicle_year, vehicle_reg_no, problem_description, service_location, preferred_date, preferred_time_slot, scheduled_date, scheduled_time_slot, status)
       VALUES
        ('demo-bd-bk-03', 'PB-BD-BK203', 'demo-bd-u-cust-1', 'garage', 'demo-bd-gar-rahman', 'demo-bd-mech-rakib', 'demo-bd-gsvc-01', 'Computerized OBD-II Engine & Sensor Scan', 'fixed', 1200, 'demo-bd-veh-01', 'cars', 'Toyota', 'Axio', 2016, 'DEMO-DHK-GA-31-1001', 'DEMO: Check Engine warning came on near Mohammadpur; rough idle at signal.', 'Mohammadpur, Dhaka', CURDATE(), '10:00-12:00', CURDATE(), '10:00-12:00', 'in_progress')
       ON DUPLICATE KEY UPDATE status='in_progress'`
    );

    await conn.query(
      `INSERT INTO repair_job_cards
        (id, job_card_number, booking_id, customer_id, vehicle_id, garage_id, assigned_mechanic_id, diagnosis, customer_reported_problem, inspection_notes, repair_recommendations, diagnostic_fee_authorized, repair_status, approval_status)
       VALUES
        ('demo-bd-job-01', 'PB-JC-BD201', 'demo-bd-bk-03', 'demo-bd-u-cust-1', 'demo-bd-veh-01', 'demo-bd-gar-rahman', 'demo-bd-mech-rakib', 'OBD code P0302 misfire detected on cylinder #2 + overdue engine oil filter.', 'DEMO: Check Engine warning + rough idle in Dhaka evening traffic.', 'Battery 12.6V healthy; ignition coil #2 insulation cracked.', 'Replace Toyota Axio Ignition Coil + Engine Oil Filter during bay visit.', 1, 'estimate_pending', 'pending')
       ON DUPLICATE KEY UPDATE repair_status='estimate_pending', approval_status='pending'`
    );

    await conn.query(
      `INSERT INTO repair_job_parts (id, job_card_id, product_id, part_name, quantity, unit_price, total_price, source_type, arrival_status)
       VALUES
        ('demo-bd-rjp-01', 'demo-bd-job-01', 'demo-bd-prod-14', 'Toyota Corolla Axio ECU Ignition Coil Pack (DEMO)', 1, 3650, 3650, 'partsbondhu_marketplace', 'estimated'),
        ('demo-bd-rjp-02', 'demo-bd-job-01', 'demo-bd-prod-01', 'Toyota Axio Engine Oil Filter (DEMO)', 1, 680, 680, 'partsbondhu_marketplace', 'estimated')
       ON DUPLICATE KEY UPDATE total_price=VALUES(total_price)`
    );

    await conn.query(
      `INSERT INTO repair_labour_charges (id, job_card_id, mechanic_id, labour_description, hours, rate, total_amount)
       VALUES ('demo-bd-rlc-01', 'demo-bd-job-01', 'demo-bd-mech-rakib', 'OBD-II Fault Scan, Coil Replacement & Throttle Reset (DEMO)', 1.50, 800, 1200)
       ON DUPLICATE KEY UPDATE total_amount=VALUES(total_amount)`
    );

    await conn.query(
      `INSERT INTO repair_estimates (id, job_card_id, estimate_number, revision_number, parts_total, labour_total, additional_charges, discount, tax, grand_total, notes, approval_status, created_by)
       VALUES ('demo-bd-est-01', 'demo-bd-job-01', 'PB-EST-BD201-R1', 1, 4330, 1200, 0, 100, 0, 5430, 'DEMO estimate awaiting customer digital approval before parts fitting.', 'pending_approval', 'demo-bd-u-gar-1')
       ON DUPLICATE KEY UPDATE grand_total=5430, approval_status='pending_approval'`
    );

    // Booking 4 -> Completed Workshop Service with Issued Invoice (Pending Demo Settlement) & Warranty
    await conn.query(
      `INSERT INTO service_bookings
        (id, booking_code, customer_user_id, provider_type, garage_id, assigned_mechanic_id, garage_service_id, service_name_snapshot, pricing_type_snapshot, quoted_price, customer_vehicle_id, vehicle_type, vehicle_brand, vehicle_model, vehicle_year, vehicle_reg_no, problem_description, service_location, preferred_date, preferred_time_slot, scheduled_date, scheduled_time_slot, status, completed_at)
       VALUES
        ('demo-bd-bk-04', 'PB-BD-BK204', 'demo-bd-u-cust-4', 'garage', 'demo-bd-gar-modern', 'demo-bd-mech-tanvir', 'demo-bd-gsvc-09', 'SUV & Crossover Full Mechanical Inspection', 'fixed', 1500, 'demo-bd-veh-07', 'cars', 'Nissan', 'X-Trail', 2018, 'DEMO-CTG-GHA-13-4001', 'DEMO: Front brake vibration & highway cooling check in Chattogram.', 'Agrabad, Chattogram', DATE_SUB(CURDATE(), INTERVAL 4 DAY), '14:00-16:00', DATE_SUB(CURDATE(), INTERVAL 4 DAY), '14:00-16:00', 'completed', DATE_SUB(NOW(), INTERVAL 3 DAY))
       ON DUPLICATE KEY UPDATE status='completed'`
    );

    await conn.query(
      `INSERT INTO repair_job_cards
        (id, job_card_number, booking_id, customer_id, vehicle_id, garage_id, assigned_mechanic_id, diagnosis, customer_reported_problem, inspection_notes, repair_recommendations, diagnostic_fee_authorized, repair_status, approval_status, actual_start_date, actual_completion_date)
       VALUES
        ('demo-bd-job-02', 'PB-JC-BD202', 'demo-bd-bk-04', 'demo-bd-u-cust-4', 'demo-bd-veh-07', 'demo-bd-gar-modern', 'demo-bd-mech-tanvir', 'Front ventilated brake discs warped beyond tolerance (25.2mm). Replaced discs & bled DOT4 fluid.', 'DEMO: Steering shudder above 70 km/h on braking.', 'Coolant concentration -15C good; rear pads 70% remaining.', 'Perform 500km gentle bedding-in for new brake rotors.', 1, 'invoiced', 'approved', DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY))
       ON DUPLICATE KEY UPDATE repair_status='invoiced', approval_status='approved'`
    );

    await conn.query(
      `INSERT INTO repair_job_tasks (id, job_card_id, task_title, task_description, assigned_mechanic_id, task_status, task_notes, started_at, completed_at)
       VALUES
        ('demo-bd-rjt-01', 'demo-bd-job-02', 'Replace Nissan X-Trail Front Brake Discs', 'Mounted new 296mm ventilated rotor pair and torqued hub nuts.', 'demo-bd-mech-tanvir', 'completed', 'Dial-gauge runout verified < 0.03mm (DEMO)', DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY)),
        ('demo-bd-rjt-02', 'demo-bd-job-02', 'Cooling System Pressure & Road Test', 'Tested cooling lines to 1.1 bar; road-tested braking smoothly.', 'demo-bd-mech-tanvir', 'completed', 'Smooth stopping performance verified (DEMO)', DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY))
       ON DUPLICATE KEY UPDATE task_status='completed'`
    );

    await conn.query(
      `INSERT INTO repair_job_parts (id, job_card_id, product_id, part_name, quantity, unit_price, total_price, source_type, arrival_status)
       VALUES ('demo-bd-rjp-03', 'demo-bd-job-02', 'demo-bd-prod-05', 'Nissan X-Trail Brake Disc (Ventilated Rotor Pair DEMO)', 1, 8900, 8900, 'partsbondhu_marketplace', 'installed')
       ON DUPLICATE KEY UPDATE arrival_status='installed'`
    );

    await conn.query(
      `INSERT INTO repair_labour_charges (id, job_card_id, mechanic_id, labour_description, hours, rate, total_amount)
       VALUES ('demo-bd-rlc-02', 'demo-bd-job-02', 'demo-bd-mech-tanvir', 'Rotor Pair Replacement & DOT4 Hydraulic Bleed (DEMO)', 2.00, 750, 1500)
       ON DUPLICATE KEY UPDATE total_amount=1500`
    );

    await conn.query(
      `INSERT INTO repair_estimates (id, job_card_id, estimate_number, revision_number, parts_total, labour_total, additional_charges, discount, tax, grand_total, notes, approval_status, customer_response_note, customer_approved_at, created_by)
       VALUES ('demo-bd-est-02', 'demo-bd-job-02', 'PB-EST-BD202-R1', 1, 8900, 1500, 0, 200, 0, 10200, 'DEMO estimate approved digitally by customer before rotor install.', 'approved', 'Approved for replacement in Chattogram bay.', DATE_SUB(NOW(), INTERVAL 4 DAY), 'demo-bd-u-gar-5')
       ON DUPLICATE KEY UPDATE approval_status='approved'`
    );

    await conn.query(
      `INSERT INTO repair_invoices (id, job_card_id, invoice_number, customer_id, garage_id, subtotal, discount, tax, total_amount, amount_paid, amount_due, payment_status, invoice_status, notes, issued_at, due_date)
       VALUES ('demo-bd-inv-02', 'demo-bd-job-02', 'PB-INV-BD202', 'demo-bd-u-cust-4', 'demo-bd-gar-modern', 10400, 200, 0, 10200, 0, 10200, 'unpaid', 'issued', 'DEMO/SAMPLE invoice issued cleanly without fabricated live gateway confirmation.', DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 4 DAY))
       ON DUPLICATE KEY UPDATE total_amount=10200, payment_status='unpaid', invoice_status='issued'`
    );

    await conn.query(
      `INSERT INTO repair_warranties (id, job_card_id, customer_id, vehicle_id, product_id, warranty_type, warranty_description, start_date, end_date, warranty_status, terms)
       VALUES ('demo-bd-war-01', 'demo-bd-job-02', 'demo-bd-u-cust-4', 'demo-bd-veh-07', 'demo-bd-prod-05', 'combined', '180-Day Ventilated Brake Disc & Caliper Workmanship Warranty (DEMO)', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 180 DAY), 'active', 'DEMO/SAMPLE warranty term: covers rotor warping or caliper installation defect within 180 days or 5,000 km.')
       ON DUPLICATE KEY UPDATE warranty_status='active'`
    );

    await conn.query(
      `INSERT INTO provider_reviews (booking_id, customer_user_id, garage_id, mechanic_id, rating, comment, status)
       VALUES ('demo-bd-bk-04', 'demo-bd-u-cust-4', 'demo-bd-gar-modern', 'demo-bd-mech-tanvir', 5, 'DEMO REVIEW: Clear digital diagnosis, exact estimate breakdown before work, and brake vibration resolved cleanly.', 'published')
       ON DUPLICATE KEY UPDATE rating=5, comment=VALUES(comment)`
    );

    await conn.query(
      `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
       SELECT 'demo-bd-job-01', NULL, 'estimate_pending', 'demo-bd-u-gar-1', 'DEMO/SAMPLE job card & estimate seeded.'
       WHERE NOT EXISTS (SELECT 1 FROM repair_job_status_history WHERE job_card_id = 'demo-bd-job-01')`
    );
    await conn.query(
      `INSERT INTO repair_job_status_history (job_card_id, old_status, new_status, changed_by, note)
       SELECT 'demo-bd-job-02', NULL, 'invoiced', 'demo-bd-u-gar-5', 'DEMO/SAMPLE completed repair & unpaid demo invoice seeded.'
       WHERE NOT EXISTS (SELECT 1 FROM repair_job_status_history WHERE job_card_id = 'demo-bd-job-02')`
    );

    await conn.commit();
    console.log(
      `[seed:bd] Seeded Bangladesh DEMO/SAMPLE dataset cleanly: ${demoAreas.length} BD areas, ${demoMerchants.length} merchants, ${demoGarages.length} garages, ${demoMechanics.length} mechanics, ${demoProducts.length + 1} spare parts across 10 categories, ${demoVehicles.length} vehicles, and connected Phase 5-6 bookings/job cards/invoices/warranties.`
    );
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const isClean = process.argv.includes('--clean');
  const runner = isClean ? cleanBangladeshDemoData : runBangladeshDemoSeed;
  runner()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[seed:bd] Failed:', err);
      await pool.end().catch(() => {});
      process.exit(1);
    });
}
