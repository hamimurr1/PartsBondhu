import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';
import { validateAddressPayload } from '../validators/phase2.validator.js';

function mapAddress(row) {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    city: row.city,
    streetAddress: row.street_address,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

export async function listAddressesForUser(userId) {
  const [rows] = await pool.query(
    'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC',
    [userId]
  );
  return rows.map(mapAddress);
}

export async function createAddressForUser(userId, payload) {
  const clean = validateAddressPayload(payload);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[countRow]] = await conn.query('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?', [userId]);
    const shouldBeDefault = clean.isDefault || Number(countRow.cnt) === 0;

    if (shouldBeDefault) {
      await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [userId]);
    }

    const [res] = await conn.query(
      `INSERT INTO addresses (user_id, label, recipient_name, phone, city, street_address, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, clean.label, clean.recipientName, clean.phone, clean.city, clean.streetAddress, shouldBeDefault ? 1 : 0]
    );

    const [[created]] = await conn.query('SELECT * FROM addresses WHERE id = ?', [res.insertId]);
    await conn.commit();
    return mapAddress(created);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function updateAddressForUser(userId, addressId, payload) {
  const [[existing]] = await pool.query('SELECT * FROM addresses WHERE id = ? AND user_id = ? LIMIT 1', [
    addressId,
    userId,
  ]);
  if (!existing) {
    throw new AppError('Delivery address not found.', 404, 'ADDRESS_NOT_FOUND');
  }

  const merged = {
    label: payload.label ?? existing.label,
    recipientName: payload.recipientName ?? existing.recipient_name,
    phone: payload.phone ?? existing.phone,
    city: payload.city ?? existing.city,
    streetAddress: payload.streetAddress ?? existing.street_address,
    isDefault: payload.isDefault !== undefined ? Boolean(payload.isDefault) : Boolean(existing.is_default),
  };
  const clean = validateAddressPayload(merged);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (clean.isDefault) {
      await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [userId]);
    }
    await conn.query(
      `UPDATE addresses
       SET label = ?, recipient_name = ?, phone = ?, city = ?, street_address = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
      [clean.label, clean.recipientName, clean.phone, clean.city, clean.streetAddress, clean.isDefault ? 1 : 0, addressId, userId]
    );
    const [[updated]] = await conn.query('SELECT * FROM addresses WHERE id = ?', [addressId]);
    await conn.commit();
    return mapAddress(updated);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function deleteAddressForUser(userId, addressId) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[existing]] = await conn.query('SELECT * FROM addresses WHERE id = ? AND user_id = ? LIMIT 1', [
      addressId,
      userId,
    ]);
    if (!existing) {
      throw new AppError('Delivery address not found.', 404, 'ADDRESS_NOT_FOUND');
    }

    await conn.query('DELETE FROM addresses WHERE id = ? AND user_id = ?', [addressId, userId]);
    if (existing.is_default) {
      await conn.query(
        'UPDATE addresses SET is_default = 1 WHERE user_id = ? ORDER BY id DESC LIMIT 1',
        [userId]
      );
    }
    await conn.commit();
    return listAddressesForUser(userId);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
