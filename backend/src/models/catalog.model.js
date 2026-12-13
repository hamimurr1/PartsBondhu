import { pool } from '../config/db.js';

export async function listProductCategories() {
  const [rows] = await pool.query(
    'SELECT id, name, name_bn AS nameBn, icon, parts_count AS count FROM product_categories ORDER BY parts_count DESC'
  );
  return rows;
}

export async function listMachineCategories() {
  const [rows] = await pool.query(
    'SELECT id, name, name_bn AS nameBn, description, icon, image_url AS image, product_count AS productCount FROM machine_categories ORDER BY product_count DESC'
  );
  return rows;
}

export async function listBrands({ machineType = '' } = {}) {
  const where = machineType ? 'WHERE mb.machine_category_id = ?' : '';
  const params = machineType ? [machineType] : [];
  const [rows] = await pool.query(
    `SELECT mb.id, mb.machine_category_id AS machineType, mb.name, mb.slug, mb.origin_country AS origin
     FROM machine_brands mb
     ${where}
     ORDER BY mb.name ASC`,
    params
  );
  return rows;
}

export async function listModels({ brand = '', machineType = '' } = {}) {
  const clauses = [];
  const params = [];
  if (brand) {
    clauses.push('(mb.id = ? OR mb.slug = ? OR LOWER(mb.name) = LOWER(?))');
    params.push(brand, brand.toLowerCase(), brand);
  }
  if (machineType) {
    clauses.push('mb.machine_category_id = ?');
    params.push(machineType);
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT mm.id, mm.brand_id AS brandId, mb.name AS brandName, mb.machine_category_id AS machineType,
            mm.name, mm.slug, mm.year_start AS yearStart, mm.year_end AS yearEnd
     FROM machine_models mm
     INNER JOIN machine_brands mb ON mb.id = mm.brand_id
     ${whereSql}
     ORDER BY mb.name ASC, mm.name ASC`,
    params
  );
  return rows;
}

export async function listInventory({ location = '', inStockOnly = false } = {}) {
  const clauses = [];
  const params = [];
  if (location) {
    clauses.push('(inv.warehouse_location LIKE ? OR m.location_label LIKE ?)');
    params.push(`%${location}%`, `%${location}%`);
  }
  if (inStockOnly) {
    clauses.push('inv.in_stock = 1 AND inv.stock_quantity > 0');
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT inv.id, inv.product_id AS productId, p.name AS productName, p.part_number AS partNumber,
            inv.sku, inv.stock_quantity AS stockQuantity, inv.low_stock_threshold AS lowStockThreshold,
            inv.in_stock AS inStock, inv.warehouse_location AS warehouseLocation,
            m.shop_name AS merchantName, inv.updated_at AS updatedAt
     FROM inventory inv
     INNER JOIN products p ON p.id = inv.product_id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     ${whereSql}
     ORDER BY inv.stock_quantity ASC`,
    params
  );
  return rows.map((r) => ({ ...r, inStock: Boolean(r.inStock) }));
}
