-- PartsBondhu Phase 7 Non-Destructive Category Alignment (ensures all 10 automotive spare-part categories exist)
SET NAMES utf8mb4;

INSERT INTO product_categories (id, name, name_bn, icon, parts_count) VALUES
  ('engine', 'Engine Parts', 'ইঞ্জিন পার্টস', 'Cpu', 4320),
  ('braking', 'Brake System', 'ব্রেক সিস্টেম', 'Disc', 2890),
  ('suspension', 'Suspension & Steering', 'সাসপেনশন ও স্টিয়ারিং', 'Compass', 2140),
  ('electrical', 'Electrical & Electronics', 'ইলেকট্রিক্যাল ও ইলেকট্রনিক্স', 'Zap', 3950),
  ('filters_lubricants', 'Filters & Lubricants', 'ফিল্টার ও লুব্রিক্যান্টস', 'Wind', 2650),
  ('cooling', 'Cooling System', 'কুলিং সিস্টেম', 'Thermometer', 1240),
  ('transmission', 'Transmission & Clutch', 'ট্রান্সমিশন ও ক্লাচ', 'Cog', 3410),
  ('body_chassis', 'Body & Exterior', 'বডি ও এক্সটেরিয়র', 'Shield', 5120),
  ('interior', 'Interior Accessories', 'ইন্টেরিয়র অ্যাক্সেসরিজ', 'Layers', 1480),
  ('tyres_wheels', 'Tyres & Wheels', 'টায়ার ও হুইল', 'Disc', 1920)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  name_bn = VALUES(name_bn),
  icon = VALUES(icon);
