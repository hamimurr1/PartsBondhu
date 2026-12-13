import { AppError } from '../utils/apiResponse.js';

/**
 * Atomically adjusts inventory within an active MySQL transaction using SELECT ... FOR UPDATE.
 * Prevents negative stock and logs every movement in inventory_movements.
 */
export async function adjustStockTx(
  conn,
  {
    productId,
    actorUserId = null,
    movementType,
    quantityDelta,
    referenceType = null,
    referenceId = null,
    note = null,
  }
) {
  const [invRows] = await conn.query(
    `SELECT inv.product_id, inv.stock_quantity, inv.low_stock_threshold, p.name, p.status, p.approval_status
     FROM inventory inv
     INNER JOIN products p ON p.id = inv.product_id
     WHERE inv.product_id = ?
     FOR UPDATE`,
    [productId]
  );

  if (!invRows[0]) {
    throw new AppError(`Inventory record not found for product ${productId}.`, 404, 'INVENTORY_NOT_FOUND');
  }

  const row = invRows[0];
  const previousQty = Number(row.stock_quantity);
  const newQty = previousQty + Number(quantityDelta);

  if (newQty < 0) {
    throw new AppError(
      `Insufficient stock for "${row.name}". Available: ${previousQty}, requested: ${Math.abs(quantityDelta)}.`,
      409,
      'INSUFFICIENT_STOCK'
    );
  }

  await conn.query(
    `UPDATE inventory
     SET stock_quantity = ?, in_stock = ?
     WHERE product_id = ?`,
    [newQty, newQty > 0 ? 1 : 0, productId]
  );

  await conn.query(
    `INSERT INTO inventory_movements
      (product_id, actor_user_id, movement_type, quantity_change, previous_quantity, new_quantity, reference_type, reference_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [productId, actorUserId, movementType, quantityDelta, previousQty, newQty, referenceType, referenceId, note]
  );

  return {
    productId,
    previousQuantity: previousQty,
    newQuantity: newQty,
    lowStockThreshold: Number(row.low_stock_threshold),
    isLowStock: newQty > 0 && newQty <= Number(row.low_stock_threshold),
  };
}
