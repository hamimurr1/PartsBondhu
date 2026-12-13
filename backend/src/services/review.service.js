import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { validateReviewPayload } from '../validators/phase2.validator.js';

async function recalculateProductRatingTx(conn, productId) {
  const [[stats]] = await conn.query(
    `SELECT COALESCE(AVG(rating), 0) AS avgRating, COUNT(*) AS totalCount
     FROM reviews
     WHERE product_id = ? AND status = 'published'`,
    [productId]
  );
  const avg = Number(stats.totalCount) > 0 ? Math.round(Number(stats.avgRating) * 100) / 100 : 4.5;
  const cnt = Number(stats.totalCount);
  await conn.query('UPDATE products SET rating = ?, reviews_count = ? WHERE id = ?', [avg, cnt, productId]);
  return { averageRating: avg, reviewsCount: cnt };
}

function mapReview(row) {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    orderId: row.order_id,
    authorName: row.author_name || 'Verified Customer',
    authorAvatar: row.author_avatar || null,
    rating: Number(row.rating),
    comment: row.comment,
    status: row.status,
    isVerifiedPurchase: Boolean(row.is_verified_purchase),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProductReviews(productId, userId = null) {
  const [[product]] = await pool.query('SELECT id, rating, reviews_count FROM products WHERE id = ? LIMIT 1', [
    productId,
  ]);
  if (!product) {
    throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }

  const [rows] = await pool.query(
    `SELECT r.*, u.name AS author_name, u.avatar_url AS author_avatar
     FROM reviews r
     INNER JOIN users u ON u.id = r.user_id
     WHERE r.product_id = ? AND (r.status = 'published' OR r.user_id = ?)
     ORDER BY r.created_at DESC`,
    [productId, userId || '']
  );

  let eligibleOrderId = null;
  if (userId) {
    const [eligibleOrders] = await pool.query(
      `SELECT o.id AS order_id
       FROM orders o
       INNER JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN ('delivered', 'confirmed')
         AND NOT EXISTS (
           SELECT 1 FROM reviews r2 WHERE r2.order_id = o.id AND r2.product_id = ? AND r2.user_id = ?
         )
       ORDER BY o.created_at DESC
       LIMIT 1`,
      [userId, productId, productId, userId]
    );
    eligibleOrderId = eligibleOrders[0]?.order_id || null;
  }

  return {
    productId,
    averageRating: Number(product.rating),
    totalReviews: Number(product.reviews_count),
    canReview: Boolean(eligibleOrderId),
    eligibleOrderId,
    reviews: rows.map(mapReview),
  };
}

export async function createProductReview(productId, userId, body = {}) {
  const clean = validateReviewPayload(body, { isPatch: false });
  const conn = await pool.getConnection();
  let createdId;

  try {
    await conn.beginTransaction();

    const [[product]] = await conn.query('SELECT id FROM products WHERE id = ? LIMIT 1', [productId]);
    if (!product) {
      throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    }

    // Locate verified purchase order for this user + product
    let verifiedOrderId = clean.orderId;
    if (verifiedOrderId) {
      const [[match]] = await conn.query(
        `SELECT o.id FROM orders o
         INNER JOIN order_items oi ON oi.order_id = o.id
         WHERE o.id = ? AND o.user_id = ? AND oi.product_id = ? AND o.status IN ('delivered', 'confirmed')
         LIMIT 1`,
        [verifiedOrderId, userId, productId]
      );
      if (!match) {
        throw new AppError(
          'Only verified purchasers of this part can submit a review.',
          403,
          'VERIFIED_PURCHASE_REQUIRED'
        );
      }
    } else {
      const [orders] = await conn.query(
        `SELECT o.id FROM orders o
         INNER JOIN order_items oi ON oi.order_id = o.id
         WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN ('delivered', 'confirmed')
         ORDER BY o.created_at DESC`,
        [userId, productId]
      );
      if (orders.length === 0) {
        throw new AppError(
          'Only verified purchasers who bought this spare part can review it.',
          403,
          'VERIFIED_PURCHASE_REQUIRED'
        );
      }
      // Pick first unreviewed order, or fall back to latest order to trigger clean duplicate check
      const [unreviewed] = await conn.query(
        `SELECT o.id FROM orders o
         INNER JOIN order_items oi ON oi.order_id = o.id
         WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN ('delivered', 'confirmed')
           AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_id = o.id AND r.product_id = ? AND r.user_id = ?)
         ORDER BY o.created_at DESC
         LIMIT 1`,
        [userId, productId, productId, userId]
      );
      verifiedOrderId = unreviewed[0]?.id || orders[0].id;
    }

    const [[duplicate]] = await conn.query(
      'SELECT id FROM reviews WHERE order_id = ? AND product_id = ? AND user_id = ? LIMIT 1',
      [verifiedOrderId, productId, userId]
    );
    if (duplicate) {
      throw new AppError('You have already reviewed this purchase item.', 409, 'DUPLICATE_REVIEW');
    }

    const [ins] = await conn.query(
      `INSERT INTO reviews (product_id, user_id, order_id, rating, comment, status, is_verified_purchase)
       VALUES (?, ?, ?, ?, ?, 'published', 1)`,
      [productId, userId, verifiedOrderId, clean.rating, clean.comment]
    );
    createdId = ins.insertId;

    const ratingSummary = await recalculateProductRatingTx(conn, productId);
    await conn.commit();

    const [[row]] = await pool.query(
      `SELECT r.*, u.name AS author_name, u.avatar_url AS author_avatar
       FROM reviews r INNER JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
      [createdId]
    );
    return { review: mapReview(row), ...ratingSummary };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function updateReview(reviewId, userId, role, body = {}) {
  const clean = validateReviewPayload(body, { isPatch: true });
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();
    const [[existing]] = await conn.query('SELECT * FROM reviews WHERE id = ? LIMIT 1', [reviewId]);
    if (!existing) {
      throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
    }
    if (role !== 'admin' && existing.user_id !== userId) {
      throw new AppError('You can only edit your own reviews.', 403, 'FORBIDDEN');
    }

    const nextRating = clean.rating ?? existing.rating;
    const nextComment = clean.comment ?? existing.comment;
    const nextStatus =
      role === 'admin' && ['published', 'pending_moderation', 'hidden'].includes(body.status)
        ? body.status
        : existing.status;

    await conn.query('UPDATE reviews SET rating = ?, comment = ?, status = ? WHERE id = ?', [
      nextRating,
      nextComment,
      nextStatus,
      reviewId,
    ]);

    const ratingSummary = await recalculateProductRatingTx(conn, existing.product_id);
    await conn.commit();

    const [[row]] = await pool.query(
      `SELECT r.*, u.name AS author_name, u.avatar_url AS author_avatar
       FROM reviews r INNER JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
      [reviewId]
    );
    return { review: mapReview(row), ...ratingSummary };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function deleteReview(reviewId, userId, role) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[existing]] = await conn.query('SELECT * FROM reviews WHERE id = ? LIMIT 1', [reviewId]);
    if (!existing) {
      throw new AppError('Review not found.', 404, 'REVIEW_NOT_FOUND');
    }
    if (role !== 'admin' && existing.user_id !== userId) {
      throw new AppError('You can only delete your own reviews.', 403, 'FORBIDDEN');
    }

    await conn.query('DELETE FROM reviews WHERE id = ?', [reviewId]);
    const ratingSummary = await recalculateProductRatingTx(conn, existing.product_id);
    await conn.commit();
    return { deletedId: Number(reviewId), ...ratingSummary };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
