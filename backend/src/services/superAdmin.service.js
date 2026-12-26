import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { logAuditAction } from './audit.service.js';
import { createNotification, getNotificationProviderStatus } from './notification.service.js';
import { getCourierProviderCapabilities, listCourierPartners } from './delivery.service.js';
import { getActiveShippingRules } from './shipping.service.js';
import { getAiProviderCapabilities } from './ai.service.js';
import { env } from '../config/env.js';

function buildDateClause(column, { range = 'all', startDate = '', endDate = '' } = {}) {
  if (range === 'today') {
    return { clause: `DATE(${column}) = CURDATE()`, params: [] };
  }
  if (range === '7d') {
    return { clause: `${column} >= DATE_SUB(NOW(), INTERVAL 7 DAY)`, params: [] };
  }
  if (range === '30d') {
    return { clause: `${column} >= DATE_SUB(NOW(), INTERVAL 30 DAY)`, params: [] };
  }
  if (range === '90d') {
    return { clause: `${column} >= DATE_SUB(NOW(), INTERVAL 90 DAY)`, params: [] };
  }
  if (range === 'custom' && startDate && endDate) {
    return { clause: `DATE(${column}) BETWEEN ? AND ?`, params: [startDate, endDate] };
  }
  return { clause: '1=1', params: [] };
}

function escapeCsvCell(val) {
  let str = String(val ?? '');
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function getSuperAdminOverview(filter = {}) {
  const ordDate = buildDateClause('created_at', filter);
  const payDate = buildDateClause('created_at', filter);
  const shipDate = buildDateClause('created_at', filter);

  const [[userTotals]] = await pool.query(
    `SELECT
       COUNT(*) AS totalUsers,
       SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS totalCustomers,
       SUM(CASE WHEN role = 'merchant' THEN 1 ELSE 0 END) AS totalMerchants,
       SUM(CASE WHEN role = 'individual_seller' THEN 1 ELSE 0 END) AS totalSellers,
       SUM(CASE WHEN role IN ('admin', 'super_admin') THEN 1 ELSE 0 END) AS totalAdmins,
       SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS activeAccounts,
       SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS suspendedAccounts
     FROM users`
  );

  const [[prodTotals]] = await pool.query(
    `SELECT
       COUNT(*) AS totalProducts,
       SUM(CASE WHEN approval_status = 'pending' AND status != 'archived' THEN 1 ELSE 0 END) AS pendingProductApprovals
     FROM products`
  );

  const [[ordTotals]] = await pool.query(
    `SELECT
       COUNT(*) AS totalOrders,
       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingOrders,
       SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmedOrders,
       SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) AS processingOrders,
       SUM(CASE WHEN status = 'shipped' THEN 1 ELSE 0 END) AS shippedOrders,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS deliveredOrders,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelledOrders,
       COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS grossSales
     FROM orders
     WHERE ${ordDate.clause}`,
    ordDate.params
  );

  const [[payTotals]] = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN status IN ('initiated', 'pending_verification') THEN amount ELSE 0 END), 0) AS pendingPayments,
       COALESCE(SUM(CASE WHEN status = 'verified' THEN amount ELSE 0 END), 0) AS successfulPayments,
       COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refundTotals,
       COUNT(CASE WHEN status = 'verified' THEN 1 END) AS verifiedCount
     FROM payment_transactions
     WHERE ${payDate.clause}`,
    payDate.params
  );

  const [[shipTotals]] = await pool.query(
    `SELECT COUNT(*) AS activeShipments
     FROM shipments
     WHERE status IN ('assigned', 'picked_up', 'in_transit', 'out_for_delivery') AND ${shipDate.clause}`,
    shipDate.params
  );

  const [[rareTotals]] = await pool.query(
    `SELECT COUNT(*) AS rarePartsRequests FROM rare_part_requests`
  );
  const [[compTotals]] = await pool.query(
    `SELECT SUM(CASE WHEN status IN ('open', 'investigating') THEN 1 ELSE 0 END) AS openComplaints FROM complaints`
  );
  const [[garTotals]] = await pool.query(
    `SELECT COUNT(*) AS totalGarages,
            SUM(CASE WHEN verification_status = 'pending' THEN 1 ELSE 0 END) AS pendingGarages,
            SUM(CASE WHEN verification_status = 'approved' THEN 1 ELSE 0 END) AS approvedGarages
     FROM garages`
  );
  const [[mechTotals]] = await pool.query(
    `SELECT COUNT(*) AS totalMechanics,
            SUM(CASE WHEN verification_status = 'pending' THEN 1 ELSE 0 END) AS pendingMechanics,
            SUM(CASE WHEN verification_status = 'approved' THEN 1 ELSE 0 END) AS approvedMechanics
     FROM mechanics`
  );
  const [[bkTotals]] = await pool.query(
    `SELECT COUNT(*) AS totalServiceBookings,
            SUM(CASE WHEN status IN ('pending', 'accepted', 'confirmed', 'in_progress') THEN 1 ELSE 0 END) AS activeServiceBookings
     FROM service_bookings`
  );

  const [trendRows] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
            COUNT(*) AS orders,
            COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS sales
     FROM orders
     WHERE ${ordDate.clause}
     GROUP BY day
     ORDER BY day ASC
     LIMIT 30`,
    ordDate.params
  );

  const [roleDist] = await pool.query(
    `SELECT role, COUNT(*) AS count FROM users GROUP BY role`
  );

  return {
    filter,
    kpis: {
      totalUsers: Number(userTotals.totalUsers || 0),
      totalCustomers: Number(userTotals.totalCustomers || 0),
      totalMerchants: Number(userTotals.totalMerchants || 0),
      totalSellers: Number(userTotals.totalSellers || 0),
      totalAdmins: Number(userTotals.totalAdmins || 0),
      activeAccounts: Number(userTotals.activeAccounts || 0),
      suspendedAccounts: Number(userTotals.suspendedAccounts || 0),
      totalProducts: Number(prodTotals.totalProducts || 0),
      pendingProductApprovals: Number(prodTotals.pendingProductApprovals || 0),
      totalOrders: Number(ordTotals.totalOrders || 0),
      ordersByStatus: {
        pending: Number(ordTotals.pendingOrders || 0),
        confirmed: Number(ordTotals.confirmedOrders || 0),
        processing: Number(ordTotals.processingOrders || 0),
        shipped: Number(ordTotals.shippedOrders || 0),
        delivered: Number(ordTotals.deliveredOrders || 0),
        cancelled: Number(ordTotals.cancelledOrders || 0),
      },
      grossSales: Math.round(Number(ordTotals.grossSales || 0) * 100) / 100,
      actualPlatformRevenue: Math.round(Number(payTotals.successfulPayments || 0) * 100) / 100,
      pendingPayments: Math.round(Number(payTotals.pendingPayments || 0) * 100) / 100,
      successfulPayments: Math.round(Number(payTotals.successfulPayments || 0) * 100) / 100,
      refundTotals: Math.round(Number(payTotals.refundTotals || 0) * 100) / 100,
      activeShipments: Number(shipTotals.activeShipments || 0),
      rarePartsRequests: Number(rareTotals.rarePartsRequests || 0),
      openComplaints: Number(compTotals.openComplaints || 0),
      totalGarages: Number(garTotals.totalGarages || 0),
      pendingGarages: Number(garTotals.pendingGarages || 0),
      approvedGarages: Number(garTotals.approvedGarages || 0),
      totalMechanics: Number(mechTotals.totalMechanics || 0),
      pendingMechanics: Number(mechTotals.pendingMechanics || 0),
      approvedMechanics: Number(mechTotals.approvedMechanics || 0),
      totalServiceBookings: Number(bkTotals.totalServiceBookings || 0),
      activeServiceBookings: Number(bkTotals.activeServiceBookings || 0),
    },
    charts: {
      dailyTrend: trendRows.map((t) => ({ day: t.day, orders: Number(t.orders), sales: Number(t.sales) })),
      roleDistribution: roleDist.map((r) => ({ role: r.role, count: Number(r.count) })),
    },
  };
}

export async function listUsersSuperAdmin({ page = 1, limit = 20, search = '', role = '', status = '' } = {}) {
  const where = [];
  const params = [];

  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(u.id LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
    params.push(like, like, like, like);
  }
  if (role) {
    where.push('u.role = ?');
    params.push(role);
  }
  if (status === 'active') where.push('u.is_active = 1');
  else if (status === 'suspended') where.push('u.is_active = 0');

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(`SELECT COUNT(*) AS total FROM users u ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.avatar_url, u.location,
            u.is_verified, u.is_active, u.last_login_at, u.suspended_reason, u.suspended_at, u.created_at,
            m.id AS merchant_id, m.shop_name, m.approval_status AS merchant_approval,
            ind.id AS seller_id, ind.display_name AS seller_display_name, ind.approval_status AS seller_approval
     FROM users u
     LEFT JOIN merchants m ON m.user_id = u.id
     LEFT JOIN individual_sellers ind ON ind.user_id = u.id
     ${whereSql}
     ORDER BY u.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      role: r.role,
      avatar: r.avatar_url,
      location: r.location,
      isVerified: Boolean(r.is_verified),
      isActive: Boolean(r.is_active),
      lastLoginAt: r.last_login_at,
      suspendedReason: r.suspended_reason,
      suspendedAt: r.suspended_at,
      createdAt: r.created_at,
      merchant: r.merchant_id ? { id: r.merchant_id, shopName: r.shop_name, approvalStatus: r.merchant_approval } : null,
      individualSeller: r.seller_id
        ? { id: r.seller_id, displayName: r.seller_display_name, approvalStatus: r.seller_approval }
        : null,
    })),
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function getUserDetailSuperAdmin(userId) {
  const [[u]] = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.avatar_url, u.location,
            u.is_verified, u.is_active, u.last_login_at, u.suspended_reason, u.suspended_at, u.password_changed_at, u.created_at,
            up.bio, up.preferred_language, up.default_vehicle_brand, up.default_vehicle_model
     FROM users u
     LEFT JOIN user_profiles up ON up.user_id = u.id
     WHERE u.id = ? LIMIT 1`,
    [userId]
  );
  if (!u) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  const [merchants] = await pool.query('SELECT id, shop_name, city, approval_status, verified, rating FROM merchants WHERE user_id = ?', [userId]);
  const [sellers] = await pool.query('SELECT id, display_name, city, area, approval_status, nid_verified, rating FROM individual_sellers WHERE user_id = ?', [userId]);
  const [orders] = await pool.query('SELECT id, total_amount, status, payment_method, payment_status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId]);
  const [activity] = await pool.query('SELECT id, action, entity_type, entity_id, created_at FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 25', [userId]);

  return {
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      avatar: u.avatar_url,
      location: u.location,
      isVerified: Boolean(u.is_verified),
      isActive: Boolean(u.is_active),
      lastLoginAt: u.last_login_at,
      suspendedReason: u.suspended_reason,
      suspendedAt: u.suspended_at,
      passwordChangedAt: u.password_changed_at,
      createdAt: u.created_at,
      bio: u.bio,
      preferredLanguage: u.preferred_language,
    },
    merchants,
    sellers,
    orders: orders.map((o) => ({ ...o, total: Number(o.total_amount) })),
    recentActivity: activity,
  };
}

export async function updateUserAccountStatusSuperAdmin(userId, { isActive, reason = '' }, actorUserId, ipAddress = null) {
  if (userId === actorUserId && !isActive) {
    throw new AppError('Super Admin cannot suspend their own account.', 400, 'SELF_SUSPENSION_BLOCKED');
  }
  const [[target]] = await pool.query('SELECT id, role, name FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!target) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  const nextActive = Boolean(isActive);
  await pool.query(
    `UPDATE users
     SET is_active = ?,
         suspended_reason = ?,
         suspended_at = CASE WHEN ? = 0 THEN NOW() ELSE NULL END
     WHERE id = ?`,
    [nextActive ? 1 : 0, nextActive ? null : String(reason || 'Suspended by Super Admin').slice(0, 255), nextActive ? 1 : 0, userId]
  );

  await logAuditAction({
    actorUserId,
    actorRole: 'super_admin',
    action: nextActive ? 'SUPER_ADMIN_USER_REACTIVATED' : 'SUPER_ADMIN_USER_SUSPENDED',
    entityType: 'user',
    entityId: userId,
    ipAddress,
    details: { targetRole: target.role, reason: nextActive ? null : reason },
  });

  if (nextActive) {
    await createNotification({
      userId,
      type: 'system',
      title: 'Account Reactivated',
      message: 'Your PartsBondhu account access has been restored by platform administration.',
      linkUrl: '/',
      referenceType: 'user',
      referenceId: userId,
    });
  }

  return getUserDetailSuperAdmin(userId);
}

export async function listOrdersSuperAdmin({
  page = 1,
  limit = 20,
  search = '',
  status = '',
  paymentStatus = '',
  range = 'all',
  startDate = '',
  endDate = '',
  exportCsv = false,
} = {}) {
  const dateClause = buildDateClause('o.created_at', { range, startDate, endDate });
  const where = [dateClause.clause];
  const params = [...dateClause.params];

  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(o.id LIKE ? OR o.tracking_number LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like, like);
  }
  if (status) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (paymentStatus) {
    where.push('o.payment_status = ?');
    params.push(paymentStatus);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const safeLimit = exportCsv ? 500 : Math.max(1, Math.min(100, Number(limit) || 20));
  const safePage = exportCsv ? 1 : Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(
    `SELECT COUNT(*) AS total FROM orders o INNER JOIN users u ON u.id = o.user_id ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
            s.status AS shipment_status, s.tracking_number AS shipment_tracking, cp.name AS courier_name
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN shipments s ON s.order_id = o.id
     LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
     ${whereSql}
     ORDER BY o.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const mapped = rows.map((o) => ({
    id: o.id,
    customerId: o.user_id,
    customerName: o.customer_name,
    customerEmail: o.customer_email,
    customerPhone: o.customer_phone,
    subtotal: Number(o.subtotal),
    deliveryFee: Number(o.delivery_fee),
    total: Number(o.total_amount),
    status: o.status,
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    deliveryMethod: o.delivery_method,
    shippingCity: o.shipping_city,
    trackingNumber: o.shipment_tracking || o.tracking_number,
    courierName: o.courier_name || null,
    shipmentStatus: o.shipment_status || null,
    createdAt: o.created_at,
  }));

  if (exportCsv) {
    const headers = ['Order ID', 'Customer', 'Email', 'Subtotal', 'Shipping Fee', 'Total', 'Status', 'Payment Method', 'Payment Status', 'City', 'Tracking', 'Created At'];
    const csvRows = [
      headers.map(escapeCsvCell).join(','),
      ...mapped.map((o) =>
        [
          o.id,
          o.customerName,
          o.customerEmail,
          o.subtotal,
          o.deliveryFee,
          o.total,
          o.status,
          o.paymentMethod,
          o.paymentStatus,
          o.shippingCity,
          o.trackingNumber || '',
          o.createdAt ? new Date(o.createdAt).toISOString() : '',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    return { csv: csvRows.join('\n') };
  }

  const total = Number(cnt.total || 0);
  return {
    items: mapped,
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function getOrderDetailSuperAdmin(orderId) {
  const [[order]] = await pool.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
     FROM orders o INNER JOIN users u ON u.id = o.user_id WHERE o.id = ? LIMIT 1`,
    [orderId]
  );
  if (!order) throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');

  const [items] = await pool.query(
    `SELECT oi.*, m.shop_name AS merchant_name
     FROM order_items oi
     LEFT JOIN merchants m ON m.id = oi.merchant_id
     WHERE oi.order_id = ?`,
    [orderId]
  );
  const [payments] = await pool.query(
    `SELECT id, method, provider_mode, amount, currency, status, gateway_ref, account_masked, verified_at, created_at
     FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC`,
    [orderId]
  );
  const [shipments] = await pool.query(
    `SELECT s.*, cp.name AS courier_name FROM shipments s LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id WHERE s.order_id = ?`,
    [orderId]
  );
  const [history] = await pool.query('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC', [
    orderId,
  ]);

  return {
    order: {
      id: order.id,
      customer: { id: order.user_id, name: order.customer_name, email: order.customer_email, phone: order.customer_phone },
      subtotal: Number(order.subtotal),
      deliveryFee: Number(order.delivery_fee),
      total: Number(order.total_amount),
      status: order.status,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      deliveryMethod: order.delivery_method,
      shippingCity: order.shipping_city,
      deliveryAddress: order.delivery_address,
      trackingNumber: order.tracking_number,
      cancelledReason: order.cancelled_reason,
      createdAt: order.created_at,
    },
    items: items.map((i) => ({ ...i, unitPrice: Number(i.unit_price) })),
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    shipments,
    history,
  };
}

export async function listProductsAndInventorySuperAdmin({
  page = 1,
  limit = 25,
  search = '',
  category = '',
  brand = '',
  merchantId = '',
  minPrice = '',
  maxPrice = '',
  approvalStatus = '',
  stockFilter = '',
  range = 'all',
  startDate = '',
  endDate = '',
  sortBy = 'updated_at',
  sortDir = 'desc',
} = {}) {
  const where = ['1=1'];
  const params = [];
  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(p.id LIKE ? OR p.name LIKE ? OR p.part_number LIKE ? OR m.shop_name LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR mb.name LIKE ?)');
    params.push(like, like, like, like, like, like, like);
  }
  if (category) {
    where.push('p.product_category_id = ?');
    params.push(category);
  }
  if (brand) {
    where.push('(p.brand_id = ? OR LOWER(mb.name) = LOWER(?))');
    params.push(brand, brand);
  }
  if (merchantId) {
    where.push('p.merchant_id = ?');
    params.push(merchantId);
  }
  if (minPrice !== '' && Number.isFinite(Number(minPrice))) {
    where.push('p.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
    where.push('p.price <= ?');
    params.push(Number(maxPrice));
  }
  if (approvalStatus) {
    where.push('p.approval_status = ?');
    params.push(approvalStatus);
  }
  if (stockFilter === 'in_stock') where.push('inv.stock_quantity > 0');
  else if (stockFilter === 'low') where.push('inv.stock_quantity > 0 AND inv.stock_quantity <= inv.low_stock_threshold');
  else if (stockFilter === 'out') where.push('COALESCE(inv.stock_quantity, 0) = 0');
  else if (stockFilter === 'archived') where.push("p.status = 'archived'");

  if (range === 'today') where.push('DATE(p.updated_at) = CURDATE()');
  else if (range === '7d') where.push('p.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
  else if (range === '30d') where.push('p.updated_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)');
  else if (range === 'custom' && startDate && endDate) {
    where.push('DATE(p.updated_at) BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }

  const SORT_MAP = {
    updated_at: 'p.updated_at',
    created_at: 'p.created_at',
    price: 'p.price',
    stock_quantity: 'inv.stock_quantity',
    name: 'p.name',
    approval_status: 'p.approval_status',
  };
  const orderCol = SORT_MAP[sortBy] || 'p.updated_at';
  const orderDir = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN users u ON u.id = p.seller_user_id
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT p.*, inv.stock_quantity, inv.low_stock_threshold, inv.warehouse_location,
            pc.name AS category_name, mb.name AS brand_name,
            m.shop_name AS merchant_name, u.name AS seller_name, u.email AS seller_email, u.role AS seller_role,
            (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_image,
            COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.quantity ELSE 0 END), 0) AS units_sold
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN product_categories pc ON pc.id = p.product_category_id
     LEFT JOIN machine_brands mb ON mb.id = p.brand_id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN users u ON u.id = p.seller_user_id
     LEFT JOIN order_items oi ON oi.product_id = p.id
     LEFT JOIN orders o ON o.id = oi.order_id
     ${whereSql}
     GROUP BY p.id
     ORDER BY ${orderCol} ${orderDir}
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const prodIds = rows.map((r) => r.id);
  const compatByProd = new Map();
  if (prodIds.length > 0) {
    const [compatRows] = await pool.query(
      `SELECT id, product_id, brand_name AS brandName, model_name AS modelName, year_from AS yearFrom, year_to AS yearTo, fitment_notes AS fitmentNotes
       FROM product_compatibility WHERE product_id IN (${prodIds.map(() => '?').join(', ')}) ORDER BY id ASC`,
      prodIds
    );
    for (const c of compatRows) {
      if (!compatByProd.has(c.product_id)) compatByProd.set(c.product_id, []);
      compatByProd.get(c.product_id).push({
        brandName: c.brandName,
        modelName: c.modelName,
        yearFrom: c.yearFrom,
        yearTo: c.yearTo,
        fitmentNotes: c.fitmentNotes,
      });
    }
  }

  const [movements] = await pool.query(
    `SELECT im.*, p.name AS product_name, p.part_number
     FROM inventory_movements im
     INNER JOIN products p ON p.id = im.product_id
     ORDER BY im.created_at DESC, im.id DESC
     LIMIT 30`
  );

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((p) => ({
      id: p.id,
      name: p.name,
      nameBn: p.name_bn,
      description: p.description || '',
      partNumber: p.part_number,
      machineType: p.machine_category_id,
      brandId: p.brand_id,
      brandName: p.brand_name || p.brand_id,
      categoryId: p.product_category_id,
      categoryName: p.category_name || p.product_category_id,
      primaryModel: p.primary_model || '',
      condition: p.condition_type,
      price: Number(p.price),
      originalPrice: p.original_price ? Number(p.original_price) : null,
      stockCount: Number(p.stock_quantity ?? 0),
      lowStockThreshold: Number(p.low_stock_threshold ?? 5),
      isLowStock: Number(p.stock_quantity ?? 0) <= Number(p.low_stock_threshold ?? 5),
      status: p.status,
      approvalStatus: p.approval_status,
      listingType: p.listing_type,
      merchantId: p.merchant_id,
      ownerId: p.seller_user_id,
      ownerName: p.merchant_name || p.seller_name,
      ownerEmail: p.seller_email,
      ownerRole: p.seller_role,
      primaryImage: p.primary_image || null,
      compatibility: compatByProd.get(p.id) || [],
      unitsSold: Number(p.units_sold || 0),
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    })),
    movements,
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function listPaymentsSuperAdmin({ page = 1, limit = 25, method = '', status = '' } = {}) {
  const where = [];
  const params = [];
  if (method) {
    where.push('pt.method = ?');
    params.push(method);
  }
  if (status) {
    where.push('pt.status = ?');
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(`SELECT COUNT(*) AS total FROM payment_transactions pt ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT pt.id, pt.order_id, pt.user_id, pt.method, pt.provider_mode, pt.amount, pt.currency,
            pt.status, pt.gateway_ref, pt.account_masked, pt.verified_at, pt.created_at,
            u.name AS customer_name, u.email AS customer_email
     FROM payment_transactions pt
     INNER JOIN users u ON u.id = pt.user_id
     ${whereSql}
     ORDER BY pt.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const [summary] = await pool.query(
    `SELECT method, status, COUNT(*) AS txCount, COALESCE(SUM(amount), 0) AS totalAmount
     FROM payment_transactions GROUP BY method, status`
  );

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((p) => ({
      id: p.id,
      orderId: p.order_id,
      customerName: p.customer_name,
      customerEmail: p.customer_email,
      method: p.method,
      providerMode: p.provider_mode,
      amount: Number(p.amount),
      currency: p.currency,
      status: p.status,
      gatewayRef: p.gateway_ref,
      accountMasked: p.account_masked,
      verifiedAt: p.verified_at,
      createdAt: p.created_at,
    })),
    summary: summary.map((s) => ({
      method: s.method,
      status: s.status,
      txCount: Number(s.txCount),
      totalAmount: Number(s.totalAmount),
    })),
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function listShipmentsSuperAdmin({ page = 1, limit = 25, status = '' } = {}) {
  const where = status ? 'WHERE s.status = ?' : '';
  const params = status ? [status] : [];
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [[cnt]] = await pool.query(`SELECT COUNT(*) AS total FROM shipments s ${where}`, params);
  const [rows] = await pool.query(
    `SELECT s.*, cp.name AS courier_name, cp.code AS courier_code, o.total_amount
     FROM shipments s
     LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
     LEFT JOIN orders o ON o.id = s.order_id
     ${where}
     ORDER BY s.created_at DESC LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const couriers = await listCourierPartners({ includeInactive: true });
  const shippingRules = await getActiveShippingRules();
  const total = Number(cnt.total || 0);

  return {
    items: rows.map((s) => ({
      id: s.id,
      orderId: s.order_id,
      courierName: s.courier_name,
      trackingNumber: s.tracking_number,
      providerMode: s.provider_mode,
      status: s.status,
      returnStatus: s.return_status,
      failureReason: s.failure_reason,
      recipientName: s.recipient_name,
      recipientCity: s.recipient_city,
      estimatedDeliveryDate: s.estimated_delivery_date,
      createdAt: s.created_at,
    })),
    couriers,
    shippingRules,
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function listAuditLogsSuperAdmin({
  page = 1,
  limit = 30,
  action = '',
  entityType = '',
  actorUserId = '',
  recordId = '',
  range = 'all',
  startDate = '',
  endDate = '',
  search = '',
  securityOnly = false,
  sortDir = 'desc',
} = {}) {
  const where = [];
  const params = [];
  if (action) {
    where.push('al.action LIKE ?');
    params.push(`%${action.trim()}%`);
  }
  if (entityType) {
    where.push('al.entity_type = ?');
    params.push(entityType.trim());
  }
  if (actorUserId) {
    where.push('al.actor_user_id = ?');
    params.push(actorUserId.trim());
  }
  if (recordId) {
    where.push('al.entity_id LIKE ?');
    params.push(`%${recordId.trim()}%`);
  }
  if (range === 'today') where.push('DATE(al.created_at) = CURDATE()');
  else if (range === '7d') where.push('al.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
  else if (range === '30d') where.push('al.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)');
  else if (range === '90d') where.push('al.created_at >= DATE_SUB(NOW(), INTERVAL 90 DAY)');
  else if (range === 'custom' && startDate && endDate) {
    where.push('DATE(al.created_at) BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }
  if (securityOnly) {
    where.push("(al.action LIKE 'AUTH_%' OR al.action LIKE 'SUPER_ADMIN_%' OR al.action LIKE 'ADMIN_USER_%' OR al.action LIKE '%IMMUTABLE%')");
  }
  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(al.action LIKE ? OR al.entity_id LIKE ? OR al.entity_type LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR CAST(al.details_json AS CHAR) LIKE ?)');
    params.push(like, like, like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 30));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;
  const orderDir = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const [[cnt]] = await pool.query(
    `SELECT COUNT(*) AS total FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id ${whereSql}`,
    params
  );
  const [rows] = await pool.query(
    `SELECT al.*, u.name AS actor_name, u.email AS actor_email
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.actor_user_id
     ${whereSql}
     ORDER BY al.created_at ${orderDir}, al.id ${orderDir}
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  const total = Number(cnt.total || 0);
  return {
    items: rows.map((r) => ({
      id: r.id,
      actorUserId: r.actor_user_id,
      actorName: r.actor_name,
      actorEmail: r.actor_email,
      actorRole: r.actor_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      ipAddress: r.ip_address,
      details: typeof r.details_json === 'string' ? JSON.parse(r.details_json) : r.details_json,
      createdAt: r.created_at,
    })),
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
  };
}

export async function getSystemSettingsAndStatus() {
  const [[settingsRow]] = await pool.query("SELECT * FROM platform_settings WHERE id = 'default' LIMIT 1");
  const shippingRules = await getActiveShippingRules();
  const notificationStatus = getNotificationProviderStatus();
  const courierStatus = getCourierProviderCapabilities();
  const aiStatus = getAiProviderCapabilities();
  const cloudinaryConfigured = Boolean(
    env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
  );

  return {
    settings: {
      platformName: settingsRow?.platform_name || 'PartsBondhu',
      maintenanceMode: Boolean(settingsRow?.maintenance_mode),
      maintenanceMessage:
        settingsRow?.maintenance_message || 'Scheduled system maintenance in progress. Please check back shortly.',
      commissionRate: Number(settingsRow?.commission_rate ?? 5.0),
      allowMerchantRegistration: settingsRow ? Boolean(settingsRow.allow_merchant_registration) : true,
      allowSellerRegistration: settingsRow ? Boolean(settingsRow.allow_seller_registration) : true,
      updatedAt: settingsRow?.updated_at || null,
    },
    shippingRules,
    providers: {
      notifications: notificationStatus,
      courier: courierStatus,
      ai: aiStatus,
      storage: {
        provider: cloudinaryConfigured ? 'cloudinary' : 'local-multer',
        cloudinaryConfigured,
      },
      bootstrapConfigured: Boolean(process.env.SUPER_ADMIN_EMAIL?.trim()),
    },
  };
}

export async function updateSystemSettingsSuperAdmin(body = {}, actorUserId, ipAddress = null) {
  const current = (await getSystemSettingsAndStatus()).settings;
  const commissionRate =
    body.commissionRate !== undefined ? Number(body.commissionRate) : current.commissionRate;
  if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 50) {
    throw new AppError('Commission rate must be between 0% and 50%.', 400, 'VALIDATION_ERROR');
  }

  const nextName = body.platformName ? String(body.platformName).trim().slice(0, 120) : current.platformName;
  const nextMaintenance = body.maintenanceMode !== undefined ? Boolean(body.maintenanceMode) : current.maintenanceMode;
  const nextMsg =
    body.maintenanceMessage !== undefined
      ? String(body.maintenanceMessage).trim().slice(0, 300)
      : current.maintenanceMessage;
  const nextAllowMerch =
    body.allowMerchantRegistration !== undefined
      ? Boolean(body.allowMerchantRegistration)
      : current.allowMerchantRegistration;
  const nextAllowSeller =
    body.allowSellerRegistration !== undefined
      ? Boolean(body.allowSellerRegistration)
      : current.allowSellerRegistration;

  await pool.query(
    `INSERT INTO platform_settings
      (id, platform_name, maintenance_mode, maintenance_message, commission_rate, allow_merchant_registration, allow_seller_registration, updated_by)
     VALUES ('default', ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       platform_name=VALUES(platform_name),
       maintenance_mode=VALUES(maintenance_mode),
       maintenance_message=VALUES(maintenance_message),
       commission_rate=VALUES(commission_rate),
       allow_merchant_registration=VALUES(allow_merchant_registration),
       allow_seller_registration=VALUES(allow_seller_registration),
       updated_by=VALUES(updated_by)`,
    [
      nextName,
      nextMaintenance ? 1 : 0,
      nextMsg,
      commissionRate,
      nextAllowMerch ? 1 : 0,
      nextAllowSeller ? 1 : 0,
      actorUserId,
    ]
  );

  await logAuditAction({
    actorUserId,
    actorRole: 'super_admin',
    action: 'SUPER_ADMIN_SETTINGS_UPDATED',
    entityType: 'platform_settings',
    entityId: 'default',
    ipAddress,
    details: { maintenanceMode: nextMaintenance, commissionRate, allowMerchantRegistration: nextAllowMerch },
  });

  return getSystemSettingsAndStatus();
}
