import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { logAuditAction } from './audit.service.js';
import { adjustStockTx } from './inventory.service.js';
import { createNotification, broadcastAnnouncement } from './notification.service.js';

export async function getAdminOverviewAndAnalytics() {
  const [[userCounts]] = await pool.query(
    `SELECT
       SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS totalCustomers,
       SUM(CASE WHEN role = 'merchant' THEN 1 ELSE 0 END) AS totalMerchantUsers,
       SUM(CASE WHEN role = 'individual_seller' THEN 1 ELSE 0 END) AS totalSellerUsers,
       COUNT(*) AS totalUsers
     FROM users`
  );

  const [[merchantStats]] = await pool.query(
    `SELECT
       COUNT(*) AS totalShops,
       SUM(CASE WHEN approval_status = 'approved' THEN 1 ELSE 0 END) AS approvedShops,
       SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END) AS pendingShops
     FROM merchants`
  );

  const [[sellerStats]] = await pool.query(
    `SELECT
       COUNT(*) AS totalIndividualSellers,
       SUM(CASE WHEN approval_status = 'approved' THEN 1 ELSE 0 END) AS approvedSellers,
       SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END) AS pendingSellers
     FROM individual_sellers`
  );

  const [[productStats]] = await pool.query(
    `SELECT
       COUNT(*) AS totalProducts,
       SUM(CASE WHEN status = 'active' AND approval_status = 'approved' THEN 1 ELSE 0 END) AS liveProducts,
       SUM(CASE WHEN approval_status = 'pending' AND status != 'archived' THEN 1 ELSE 0 END) AS pendingProducts
     FROM products
     WHERE status != 'archived'`
  );

  const [[orderStats]] = await pool.query(
    `SELECT
       COUNT(*) AS totalOrders,
       COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS totalRevenue,
       SUM(CASE WHEN payment_status IN ('unpaid', 'pending_verification') AND status != 'cancelled' THEN 1 ELSE 0 END) AS pendingPaymentsCount,
       COALESCE(SUM(CASE WHEN payment_status IN ('unpaid', 'pending_verification') AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS pendingPaymentsAmount
     FROM orders`
  );

  const [[complaintStats]] = await pool.query(
    `SELECT SUM(CASE WHEN status IN ('open', 'investigating') THEN 1 ELSE 0 END) AS openComplaints FROM complaints`
  );

  const [categoryDistribution] = await pool.query(
    `SELECT mc.id, mc.name, COUNT(p.id) AS listingCount,
            COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS revenue
     FROM machine_categories mc
     LEFT JOIN products p ON p.machine_category_id = mc.id AND p.status = 'active'
     LEFT JOIN order_items oi ON oi.product_id = p.id
     GROUP BY mc.id, mc.name
     ORDER BY listingCount DESC`
  );

  const [revenueTrend] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%b %Y') AS month,
            DATE_FORMAT(created_at, '%Y-%m') AS sortKey,
            COUNT(*) AS orders,
            COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
     FROM orders
     GROUP BY sortKey, month
     ORDER BY sortKey ASC
     LIMIT 12`
  );

  const [merchantPerformance] = await pool.query(
    `SELECT m.id, m.shop_name AS shopName, m.city, m.approval_status AS approvalStatus, m.rating,
            COUNT(DISTINCT oi.order_id) AS ordersCount,
            COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.unit_price * oi.quantity ELSE 0 END), 0) AS revenue
     FROM merchants m
     LEFT JOIN order_items oi ON oi.merchant_id = m.id
     LEFT JOIN orders o ON o.id = oi.order_id
     GROUP BY m.id, m.shop_name, m.city, m.approval_status, m.rating
     ORDER BY revenue DESC, m.rating DESC
     LIMIT 15`
  );

  const [sellerPerformance] = await pool.query(
    `SELECT ind.id, ind.user_id AS userId, ind.display_name AS displayName, ind.city, ind.approval_status AS approvalStatus, ind.rating,
            COUNT(DISTINCT oi.order_id) AS ordersCount,
            COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.unit_price * oi.quantity ELSE 0 END), 0) AS revenue
     FROM individual_sellers ind
     LEFT JOIN order_items oi ON oi.seller_user_id = ind.user_id
     LEFT JOIN orders o ON o.id = oi.order_id
     GROUP BY ind.id, ind.user_id, ind.display_name, ind.city, ind.approval_status, ind.rating
     ORDER BY revenue DESC
     LIMIT 15`
  );

  const [popularProducts] = await pool.query(
    `SELECT p.id, p.name, p.part_number AS partNumber, p.price, p.rating, p.reviews_count AS reviewsCount,
            COALESCE(SUM(oi.quantity), 0) AS unitsSold,
            COALESCE(inv.stock_quantity, 0) AS stockCount
     FROM products p
     LEFT JOIN order_items oi ON oi.product_id = p.id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.status = 'active'
     GROUP BY p.id, p.name, p.part_number, p.price, p.rating, p.reviews_count, inv.stock_quantity
     ORDER BY unitsSold DESC, p.rating DESC
     LIMIT 10`
  );

  const [paymentSummary] = await pool.query(
    `SELECT method, status, COUNT(*) AS txCount, COALESCE(SUM(amount), 0) AS totalAmount
     FROM payment_transactions
     GROUP BY method, status`
  );

  const [deliveryPerformance] = await pool.query(
    `SELECT status, COUNT(*) AS shipmentCount
     FROM shipments
     GROUP BY status`
  );

  const [courierAllocation] = await pool.query(
    `SELECT cp.id, cp.name, cp.code, cp.coverage_area AS coverageArea, COUNT(s.id) AS assignedShipments
     FROM courier_partners cp
     LEFT JOIN shipments s ON s.courier_partner_id = cp.id
     GROUP BY cp.id, cp.name, cp.code, cp.coverage_area
     ORDER BY assignedShipments DESC`
  );

  return {
    kpis: {
      totalUsers: Number(userCounts?.totalUsers || 0),
      totalCustomers: Number(userCounts?.totalCustomers || 0),
      totalMerchants: Number(merchantStats?.totalShops || 0),
      approvedMerchants: Number(merchantStats?.approvedShops || 0),
      pendingMerchants: Number(merchantStats?.pendingShops || 0),
      totalSellers: Number(sellerStats?.totalIndividualSellers || 0),
      pendingSellers: Number(sellerStats?.pendingSellers || 0),
      totalProducts: Number(productStats?.totalProducts || 0),
      liveProducts: Number(productStats?.liveProducts || 0),
      pendingProducts: Number(productStats?.pendingProducts || 0),
      totalOrders: Number(orderStats?.totalOrders || 0),
      totalRevenue: Math.round(Number(orderStats?.totalRevenue || 0) * 100) / 100,
      pendingPaymentsCount: Number(orderStats?.pendingPaymentsCount || 0),
      pendingPaymentsAmount: Math.round(Number(orderStats?.pendingPaymentsAmount || 0) * 100) / 100,
      openComplaints: Number(complaintStats?.openComplaints || 0),
    },
    charts: {
      categoryDistribution: categoryDistribution.map((c) => ({
        id: c.id,
        name: c.name,
        listings: Number(c.listingCount),
        revenue: Number(c.revenue),
      })),
      revenueTrend: revenueTrend.map((r) => ({
        month: r.month,
        orders: Number(r.orders),
        revenue: Number(r.revenue),
      })),
      merchantPerformance: merchantPerformance.map((m) => ({
        ...m,
        rating: Number(m.rating),
        ordersCount: Number(m.ordersCount),
        revenue: Number(m.revenue),
      })),
      sellerPerformance: sellerPerformance.map((s) => ({
        ...s,
        rating: Number(s.rating),
        ordersCount: Number(s.ordersCount),
        revenue: Number(s.revenue),
      })),
      popularProducts: popularProducts.map((p) => ({
        ...p,
        price: Number(p.price),
        rating: Number(p.rating),
        reviewsCount: Number(p.reviewsCount),
        unitsSold: Number(p.unitsSold),
        stockCount: Number(p.stockCount),
      })),
      paymentSummary: paymentSummary.map((ps) => ({
        method: ps.method,
        status: ps.status,
        count: Number(ps.txCount),
        amount: Number(ps.totalAmount),
      })),
      deliveryPerformance: deliveryPerformance.map((dp) => ({
        status: dp.status,
        count: Number(dp.shipmentCount),
      })),
      courierAllocation: courierAllocation.map((ca) => ({
        ...ca,
        assignedShipments: Number(ca.assignedShipments),
      })),
    },
  };
}

export async function listAllUsersAdmin({ role = '', search = '' } = {}) {
  const where = [];
  const params = [];
  if (role) {
    where.push('role = ?');
    params.push(role);
  }
  if (search) {
    const like = `%${search.trim()}%`;
    where.push('(name LIKE ? OR email LIKE ? OR phone LIKE ? OR location LIKE ?)');
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT id, name, email, phone, role, location, is_verified, is_active, created_at
     FROM users ${whereSql} ORDER BY created_at DESC LIMIT 200`,
    params
  );
  return rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    location: u.location,
    isVerified: Boolean(u.is_verified),
    isActive: Boolean(u.is_active),
    createdAt: u.created_at,
  }));
}

export async function updateUserAdmin(userId, body = {}, actorUserId, ipAddress = null) {
  const [[target]] = await pool.query('SELECT id, role, is_active, is_verified FROM users WHERE id = ? LIMIT 1', [
    userId,
  ]);
  if (!target) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  if (userId === actorUserId && body.isActive === false) {
    throw new AppError('Admin cannot deactivate their own active account.', 400, 'SELF_DEACTIVATION_BLOCKED');
  }

  const nextActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : target.is_active;
  const nextVerified = body.isVerified !== undefined ? (body.isVerified ? 1 : 0) : target.is_verified;
  const nextRole =
    body.role && ['customer', 'merchant', 'individual_seller', 'admin'].includes(body.role)
      ? body.role
      : target.role;

  await pool.query('UPDATE users SET is_active = ?, is_verified = ?, role = ? WHERE id = ?', [
    nextActive,
    nextVerified,
    nextRole,
    userId,
  ]);

  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'ADMIN_USER_UPDATED',
    entityType: 'user',
    entityId: userId,
    ipAddress,
    details: { isActive: Boolean(nextActive), isVerified: Boolean(nextVerified), role: nextRole },
  });

  return { id: userId, isActive: Boolean(nextActive), isVerified: Boolean(nextVerified), role: nextRole };
}

export async function listMerchantsAndSellersAdmin() {
  const [merchants] = await pool.query(
    `SELECT m.*, u.name AS owner_name, u.email AS owner_email
     FROM merchants m
     INNER JOIN users u ON u.id = m.user_id
     ORDER BY FIELD(m.approval_status, 'pending', 'approved', 'suspended', 'rejected'), m.created_at DESC`
  );
  const [sellers] = await pool.query(
    `SELECT ind.*, u.name AS owner_name, u.email AS owner_email
     FROM individual_sellers ind
     INNER JOIN users u ON u.id = ind.user_id
     ORDER BY FIELD(ind.approval_status, 'pending', 'approved', 'rejected'), ind.created_at DESC`
  );

  return {
    merchants: merchants.map((m) => ({
      id: m.id,
      userId: m.user_id,
      shopName: m.shop_name,
      ownerName: m.owner_name,
      ownerEmail: m.owner_email,
      city: m.city,
      locationLabel: m.location_label,
      specialty: m.specialty,
      tradeLicense: m.trade_license,
      verified: Boolean(m.verified),
      approvalStatus: m.approval_status,
      rating: Number(m.rating),
      createdAt: m.created_at,
    })),
    sellers: sellers.map((s) => ({
      id: s.id,
      userId: s.user_id,
      displayName: s.display_name,
      ownerName: s.owner_name,
      ownerEmail: s.owner_email,
      city: s.city,
      area: s.area,
      phone: s.phone,
      nidVerified: Boolean(s.nid_verified),
      approvalStatus: s.approval_status,
      rating: Number(s.rating),
      createdAt: s.created_at,
    })),
  };
}

export async function updateMerchantApprovalAdmin(merchantId, status, actorUserId, ipAddress = null) {
  if (!['pending', 'approved', 'rejected', 'suspended'].includes(status)) {
    throw new AppError('Invalid approvalStatus.', 400, 'VALIDATION_ERROR');
  }
  const [[m]] = await pool.query('SELECT id, user_id, shop_name FROM merchants WHERE id = ? LIMIT 1', [merchantId]);
  if (!m) throw new AppError('Merchant not found.', 404, 'MERCHANT_NOT_FOUND');

  await pool.query('UPDATE merchants SET approval_status = ?, verified = ? WHERE id = ?', [
    status,
    status === 'approved' ? 1 : 0,
    merchantId,
  ]);
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'MERCHANT_APPROVAL_UPDATED',
    entityType: 'merchant',
    entityId: merchantId,
    ipAddress,
    details: { approvalStatus: status },
  });
  await createNotification({
    userId: m.user_id,
    type: 'merchant_approval',
    title: `Merchant Verification: ${status.toUpperCase()}`,
    message: `Your shop "${m.shop_name}" verification status was updated to ${status}.`,
    linkUrl: '/merchant-dashboard',
    referenceType: 'merchant',
    referenceId: merchantId,
  });
  return { id: merchantId, approvalStatus: status };
}

export async function updateSellerApprovalAdmin(sellerId, status, actorUserId, ipAddress = null) {
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    throw new AppError('Invalid approvalStatus.', 400, 'VALIDATION_ERROR');
  }
  const [[s]] = await pool.query('SELECT id, user_id, display_name FROM individual_sellers WHERE id = ? LIMIT 1', [
    sellerId,
  ]);
  if (!s) throw new AppError('Seller not found.', 404, 'SELLER_NOT_FOUND');

  await pool.query('UPDATE individual_sellers SET approval_status = ?, nid_verified = ? WHERE id = ?', [
    status,
    status === 'approved' ? 1 : 0,
    sellerId,
  ]);
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'SELLER_APPROVAL_UPDATED',
    entityType: 'individual_seller',
    entityId: sellerId,
    ipAddress,
    details: { approvalStatus: status },
  });
  await createNotification({
    userId: s.user_id,
    type: 'merchant_approval',
    title: `Individual Seller Verification: ${status.toUpperCase()}`,
    message: `Your seller profile "${s.display_name}" status is now ${status}.`,
    linkUrl: '/seller-dashboard',
    referenceType: 'individual_seller',
    referenceId: sellerId,
  });
  return { id: sellerId, approvalStatus: status };
}

export async function listProductsAdmin() {
  const [rows] = await pool.query(
    `SELECT p.*, inv.stock_quantity, m.shop_name AS merchant_name, u.name AS seller_name
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     LEFT JOIN merchants m ON m.id = p.merchant_id
     LEFT JOIN users u ON u.id = p.seller_user_id
     WHERE p.status != 'archived'
     ORDER BY FIELD(p.approval_status, 'pending', 'approved', 'rejected'), p.created_at DESC
     LIMIT 200`
  );
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    partNumber: p.part_number,
    machineType: p.machine_category_id,
    condition: p.condition_type,
    price: Number(p.price),
    stockCount: Number(p.stock_quantity ?? 0),
    status: p.status,
    approvalStatus: p.approval_status,
    listingType: p.listing_type,
    sellerName: p.merchant_name || p.seller_name,
    createdAt: p.created_at,
  }));
}

export async function listOrdersAndPaymentsAdmin() {
  const [orders] = await pool.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email,
            s.id AS shipment_id, s.status AS shipment_status, cp.name AS courier_name
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN shipments s ON s.order_id = o.id
     LEFT JOIN courier_partners cp ON cp.id = s.courier_partner_id
     ORDER BY o.created_at DESC
     LIMIT 150`
  );

  const [payments] = await pool.query(
    `SELECT pt.*, u.name AS customer_name, u.email AS customer_email
     FROM payment_transactions pt
     INNER JOIN users u ON u.id = pt.user_id
     ORDER BY pt.created_at DESC
     LIMIT 150`
  );

  return {
    orders: orders.map((o) => ({
      id: o.id,
      userId: o.user_id,
      customerName: o.customer_name,
      customerEmail: o.customer_email,
      total: Number(o.total_amount),
      status: o.status,
      paymentMethod: o.payment_method,
      paymentStatus: o.payment_status,
      shippingCity: o.shipping_city,
      trackingNumber: o.tracking_number,
      shipmentId: o.shipment_id,
      shipmentStatus: o.shipment_status,
      courierName: o.courier_name,
      createdAt: o.created_at,
    })),
    payments: payments.map((p) => ({
      id: p.id,
      orderId: p.order_id,
      customerName: p.customer_name,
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
  };
}

export async function processOrderRefundAdmin(orderId, { reason = 'Admin refund processed', cancelOrder = true }, actorUserId, ipAddress = null) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[order]] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!order) throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');

    if (cancelOrder && order.status !== 'cancelled') {
      const [items] = await conn.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) {
        if (item.product_id) {
          await adjustStockTx(conn, {
            productId: item.product_id,
            actorUserId,
            movementType: 'cancel_restore',
            quantityDelta: Number(item.quantity),
            referenceType: 'refund',
            referenceId: orderId,
            note: `Stock restored on admin refund (${reason})`,
          });
        }
      }
      await conn.query(
        "UPDATE orders SET status = 'cancelled', payment_status = 'refunded', cancelled_reason = ?, cancelled_at = NOW() WHERE id = ?",
        [reason.slice(0, 255), orderId]
      );
      await conn.query("UPDATE order_items SET item_status = 'cancelled' WHERE order_id = ?", [orderId]);
    } else {
      await conn.query("UPDATE orders SET payment_status = 'refunded' WHERE id = ?", [orderId]);
    }

    await conn.query("UPDATE payment_transactions SET status = 'refunded' WHERE order_id = ? AND status = 'verified'", [
      orderId,
    ]);
    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, actor_user_id) VALUES (?, ?, ?, ?)',
      [orderId, cancelOrder ? 'cancelled' : order.status, `Refund processed: ${reason}`, actorUserId]
    );

    await logAuditAction(
      {
        actorUserId,
        actorRole: 'admin',
        action: 'ADMIN_REFUND_PROCESSED',
        entityType: 'order',
        entityId: orderId,
        ipAddress,
        details: { reason, cancelOrder },
      },
      conn
    );

    await createNotification(
      {
        userId: order.user_id,
        type: 'payment_status',
        title: `Refund Processed for Order #${orderId}`,
        message: `Your refund for ৳${Number(order.total_amount)} has been marked refunded (${reason}).`,
        linkUrl: '/customer-dashboard?tab=orders',
        referenceType: 'order',
        referenceId: orderId,
      },
      conn
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return { orderId, paymentStatus: 'refunded' };
}

export async function getTaxonomiesAdmin() {
  const [machineCategories] = await pool.query('SELECT * FROM machine_categories ORDER BY name ASC');
  const [productCategories] = await pool.query('SELECT * FROM product_categories ORDER BY name ASC');
  const [brands] = await pool.query('SELECT * FROM machine_brands ORDER BY name ASC');
  const [models] = await pool.query(
    `SELECT mm.*, mb.name AS brand_name, mb.machine_category_id
     FROM machine_models mm
     INNER JOIN machine_brands mb ON mb.id = mm.brand_id
     ORDER BY mm.name ASC LIMIT 200`
  );
  return { machineCategories, productCategories, brands, models };
}

export async function createTaxonomyItemAdmin(kind, body = {}, actorUserId, ipAddress = null) {
  if (kind === 'category') {
    const name = String(body.name || '').trim();
    const id = String(body.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 64);
    if (!name || !id) throw new AppError('Category id and name are required.', 400, 'VALIDATION_ERROR');
    await pool.query(
      `INSERT INTO product_categories (id, name, icon, parts_count)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), icon=VALUES(icon)`,
      [id, name, body.icon || 'Cog', Number(body.partsCount || 0)]
    );
  } else if (kind === 'brand') {
    const name = String(body.name || '').trim();
    const machineCategoryId = String(body.machineCategoryId || 'motorcycles').trim();
    const slug = String(body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    const id = `${machineCategoryId}_${slug}`;
    if (!name) throw new AppError('Brand name is required.', 400, 'VALIDATION_ERROR');
    await pool.query(
      `INSERT INTO machine_brands (id, machine_category_id, name, slug, origin_country)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), origin_country=VALUES(origin_country)`,
      [id, machineCategoryId, name, slug, body.originCountry || 'Japan']
    );
  } else if (kind === 'model') {
    const brandId = String(body.brandId || '').trim();
    const name = String(body.name || '').trim();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (!brandId || !name) throw new AppError('brandId and model name are required.', 400, 'VALIDATION_ERROR');
    await pool.query(
      `INSERT INTO machine_models (brand_id, name, slug, year_start, year_end)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name)`,
      [brandId, name, slug, Number(body.yearStart || 2015), Number(body.yearEnd || 2026)]
    );
  } else {
    throw new AppError('Unsupported taxonomy kind.', 400, 'VALIDATION_ERROR');
  }

  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: `TAXONOMY_${kind.toUpperCase()}_UPSERTED`,
    entityType: kind,
    entityId: body.id || body.name,
    ipAddress,
  });

  return getTaxonomiesAdmin();
}

export async function listReviewsAndComplaintsAdmin() {
  const [reviews] = await pool.query(
    `SELECT r.*, p.name AS product_name, u.name AS author_name
     FROM reviews r
     INNER JOIN products p ON p.id = r.product_id
     INNER JOIN users u ON u.id = r.user_id
     ORDER BY r.created_at DESC LIMIT 100`
  );
  const [complaints] = await pool.query(
    `SELECT c.*, u.name AS customer_name, u.email AS customer_email
     FROM complaints c
     INNER JOIN users u ON u.id = c.user_id
     ORDER BY FIELD(c.status, 'open', 'investigating', 'resolved', 'dismissed'), c.created_at DESC LIMIT 100`
  );
  return { reviews, complaints };
}

export async function moderateReviewAdmin(reviewId, status, actorUserId, ipAddress = null) {
  if (!['published', 'pending_moderation', 'hidden'].includes(status)) {
    throw new AppError('Invalid review moderation status.', 400, 'VALIDATION_ERROR');
  }
  const [[rev]] = await pool.query('SELECT id, product_id FROM reviews WHERE id = ? LIMIT 1', [reviewId]);
  if (!rev) throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');

  await pool.query('UPDATE reviews SET status = ? WHERE id = ?', [status, reviewId]);
  const [[stats]] = await pool.query(
    "SELECT COALESCE(AVG(rating), 0) AS avgRating, COUNT(*) AS cnt FROM reviews WHERE product_id = ? AND status = 'published'",
    [rev.product_id]
  );
  await pool.query('UPDATE products SET rating = ?, reviews_count = ? WHERE id = ?', [
    Number(stats.cnt) > 0 ? Math.round(Number(stats.avgRating) * 100) / 100 : 4.5,
    Number(stats.cnt),
    rev.product_id,
  ]);
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'REVIEW_MODERATED',
    entityType: 'review',
    entityId: String(reviewId),
    ipAddress,
    details: { status },
  });
  return { id: Number(reviewId), status };
}

export async function resolveComplaintAdmin(complaintId, { status, adminNotes }, actorUserId, ipAddress = null) {
  if (!['open', 'investigating', 'resolved', 'dismissed'].includes(status)) {
    throw new AppError('Invalid complaint status.', 400, 'VALIDATION_ERROR');
  }
  const [[comp]] = await pool.query('SELECT * FROM complaints WHERE id = ? LIMIT 1', [complaintId]);
  if (!comp) throw new AppError('Complaint not found.', 404, 'COMPLAINT_NOT_FOUND');

  await pool.query(
    'UPDATE complaints SET status = ?, admin_notes = ?, resolved_by = ?, resolved_at = CASE WHEN ? IN (\'resolved\',\'dismissed\') THEN NOW() ELSE resolved_at END WHERE id = ?',
    [status, adminNotes || comp.admin_notes, actorUserId, status, complaintId]
  );
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'COMPLAINT_UPDATED',
    entityType: 'complaint',
    entityId: complaintId,
    ipAddress,
    details: { status, adminNotes },
  });
  await createNotification({
    userId: comp.user_id,
    type: 'system',
    title: `Support Ticket ${complaintId}: ${status.toUpperCase()}`,
    message: adminNotes || `Your complaint "${comp.subject}" status is now ${status}.`,
    linkUrl: '/customer-dashboard?tab=orders',
    referenceType: 'complaint',
    referenceId: complaintId,
  });
  return { id: complaintId, status, adminNotes };
}

export async function listBanners({ activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE is_active = 1' : '';
  const [rows] = await pool.query(`SELECT * FROM banners ${where} ORDER BY sort_order ASC, created_at DESC`);
  return rows.map((b) => ({
    id: b.id,
    title: b.title,
    titleBn: b.title_bn,
    subtitle: b.subtitle,
    badgeText: b.badge_text,
    ctaLabel: b.cta_label,
    ctaLink: b.cta_link,
    imageUrl: b.image_url,
    placement: b.placement,
    isActive: Boolean(b.is_active),
    sortOrder: Number(b.sort_order),
  }));
}

export async function createBannerAdmin(body = {}, actorUserId, ipAddress = null) {
  const title = String(body.title || '').trim();
  if (title.length < 3) throw new AppError('Banner title is required.', 400, 'VALIDATION_ERROR');
  const id = `ban-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
  await pool.query(
    `INSERT INTO banners
      (id, title, title_bn, subtitle, badge_text, cta_label, cta_link, image_url, placement, is_active, sort_order, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      title,
      body.titleBn || null,
      body.subtitle || null,
      body.badgeText || 'PROMO',
      body.ctaLabel || 'Explore Now',
      body.ctaLink || '/marketplace',
      body.imageUrl || null,
      ['hero', 'marketplace', 'announcement'].includes(body.placement) ? body.placement : 'marketplace',
      body.isActive !== false ? 1 : 0,
      Number(body.sortOrder || 0),
      actorUserId,
    ]
  );
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'BANNER_CREATED',
    entityType: 'banner',
    entityId: id,
    ipAddress,
    details: { title },
  });
  return listBanners({ activeOnly: false });
}

export async function updateBannerAdmin(id, body = {}, actorUserId, ipAddress = null) {
  const [[b]] = await pool.query('SELECT * FROM banners WHERE id = ? LIMIT 1', [id]);
  if (!b) throw new AppError('Banner not found.', 404, 'BANNER_NOT_FOUND');
  await pool.query(
    `UPDATE banners SET title = ?, subtitle = ?, badge_text = ?, cta_label = ?, cta_link = ?, placement = ?, is_active = ? WHERE id = ?`,
    [
      body.title ?? b.title,
      body.subtitle ?? b.subtitle,
      body.badgeText ?? b.badge_text,
      body.ctaLabel ?? b.cta_label,
      body.ctaLink ?? b.cta_link,
      ['hero', 'marketplace', 'announcement'].includes(body.placement) ? body.placement : b.placement,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : b.is_active,
      id,
    ]
  );
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'BANNER_UPDATED',
    entityType: 'banner',
    entityId: id,
    ipAddress,
  });
  return listBanners({ activeOnly: false });
}

export async function deleteBannerAdmin(id, actorUserId, ipAddress = null) {
  await pool.query('DELETE FROM banners WHERE id = ?', [id]);
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'BANNER_DELETED',
    entityType: 'banner',
    entityId: id,
    ipAddress,
  });
  return listBanners({ activeOnly: false });
}

export async function sendAdminAnnouncement(body = {}, actorUserId, ipAddress = null) {
  const res = await broadcastAnnouncement(body);
  await logAuditAction({
    actorUserId,
    actorRole: 'admin',
    action: 'ADMIN_ANNOUNCEMENT_SENT',
    entityType: 'notification',
    entityId: res.targetRole,
    ipAddress,
    details: { title: body.title, sentCount: res.sentCount },
  });
  return res;
}
