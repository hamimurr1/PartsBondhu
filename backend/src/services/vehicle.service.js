import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { AppError } from '../utils/apiResponse.js';

function mapVehicle(r) {
  return {
    id: r.id,
    userId: r.user_id,
    machineCategoryId: r.machine_category_id,
    machineCategoryName: r.machine_category_name || undefined,
    brandId: r.brand_id,
    brandName: r.brand_name,
    modelName: r.model_name,
    vehicleYear: r.vehicle_year ? Number(r.vehicle_year) : null,
    registrationNo: r.registration_no || '',
    fuelType: r.fuel_type,
    mileageKm: r.mileage_km !== null && r.mileage_km !== undefined ? Number(r.mileage_km) : null,
    notes: r.notes || '',
    isDefault: Boolean(r.is_default),
    createdAt: r.created_at,
  };
}

export async function listCustomerVehicles(userId) {
  const [rows] = await pool.query(
    `SELECT cv.*, mc.name AS machine_category_name
     FROM customer_vehicles cv
     LEFT JOIN machine_categories mc ON mc.id = cv.machine_category_id
     WHERE cv.user_id = ?
     ORDER BY cv.is_default DESC, cv.created_at DESC`,
    [userId]
  );
  return rows.map(mapVehicle);
}

export async function createCustomerVehicle(userId, body = {}) {
  const brandName = String(body.brandName || '').trim();
  const modelName = String(body.modelName || '').trim();
  if (!brandName || !modelName) {
    throw new AppError('Vehicle brand and model are required.', 400, 'VALIDATION_ERROR');
  }

  const fuelType = ['petrol', 'octane', 'diesel', 'cng', 'hybrid', 'electric', 'other'].includes(body.fuelType)
    ? body.fuelType
    : 'petrol';
  const vehicleYear = body.vehicleYear ? Number(body.vehicleYear) : null;
  const mileageKm = body.mileageKm !== '' && body.mileageKm !== undefined && body.mileageKm !== null
    ? Number(body.mileageKm)
    : null;
  const isDefault = Boolean(body.isDefault);
  const id = `veh-${Date.now()}-${crypto.randomInt(10, 99)}`;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (isDefault) {
      await conn.query('UPDATE customer_vehicles SET is_default = 0 WHERE user_id = ?', [userId]);
    }
    await conn.query(
      `INSERT INTO customer_vehicles
        (id, user_id, machine_category_id, brand_id, brand_name, model_name, vehicle_year, registration_no, fuel_type, mileage_km, notes, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        body.machineCategoryId || null,
        body.brandId || null,
        brandName,
        modelName,
        Number.isFinite(vehicleYear) ? vehicleYear : null,
        body.registrationNo ? String(body.registrationNo).trim().slice(0, 64) : null,
        fuelType,
        Number.isFinite(mileageKm) ? mileageKm : null,
        body.notes ? String(body.notes).trim().slice(0, 255) : null,
        isDefault ? 1 : 0,
      ]
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return listCustomerVehicles(userId);
}

export async function updateCustomerVehicle(userId, vehicleId, body = {}) {
  const [[existing]] = await pool.query(
    'SELECT * FROM customer_vehicles WHERE id = ? AND user_id = ? LIMIT 1',
    [vehicleId, userId]
  );
  if (!existing) throw new AppError('Vehicle not found or unauthorized.', 404, 'VEHICLE_NOT_FOUND');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (body.isDefault) {
      await conn.query('UPDATE customer_vehicles SET is_default = 0 WHERE user_id = ?', [userId]);
    }
    await conn.query(
      `UPDATE customer_vehicles
       SET machine_category_id = ?, brand_name = ?, model_name = ?, vehicle_year = ?,
           registration_no = ?, fuel_type = ?, mileage_km = ?, notes = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
      [
        body.machineCategoryId !== undefined ? body.machineCategoryId || null : existing.machine_category_id,
        body.brandName ? String(body.brandName).trim() : existing.brand_name,
        body.modelName ? String(body.modelName).trim() : existing.model_name,
        body.vehicleYear !== undefined ? Number(body.vehicleYear) || null : existing.vehicle_year,
        body.registrationNo !== undefined ? String(body.registrationNo || '').trim() || null : existing.registration_no,
        ['petrol', 'octane', 'diesel', 'cng', 'hybrid', 'electric', 'other'].includes(body.fuelType)
          ? body.fuelType
          : existing.fuel_type,
        body.mileageKm !== undefined ? Number(body.mileageKm) || null : existing.mileage_km,
        body.notes !== undefined ? String(body.notes || '').trim() || null : existing.notes,
        body.isDefault !== undefined ? (body.isDefault ? 1 : 0) : existing.is_default,
        vehicleId,
        userId,
      ]
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return listCustomerVehicles(userId);
}

export async function deleteCustomerVehicle(userId, vehicleId) {
  const [res] = await pool.query('DELETE FROM customer_vehicles WHERE id = ? AND user_id = ?', [
    vehicleId,
    userId,
  ]);
  if (res.affectedRows === 0) throw new AppError('Vehicle not found or unauthorized.', 404, 'VEHICLE_NOT_FOUND');
  return listCustomerVehicles(userId);
}
