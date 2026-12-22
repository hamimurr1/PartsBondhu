import path from 'node:path';
import fs from 'node:fs';
import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { privateDocsUploadPath } from '../middleware/upload.middleware.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

const router = Router();

// Shared public service network metadata (real DB taxonomies)
router.get('/meta', async (_req, res, next) => {
  try {
    const [areas] = await pool.query(
      'SELECT id, city, area_name AS areaName, zone_label AS zoneLabel, latitude, longitude FROM service_areas WHERE is_active = 1 ORDER BY city ASC, area_name ASC'
    );
    const [categories] = await pool.query(
      'SELECT id, slug, name, name_bn AS nameBn, description, machine_category_id AS machineCategoryId, icon FROM provider_service_categories WHERE is_active = 1 ORDER BY name ASC'
    );
    const [machineCategories] = await pool.query(
      'SELECT id, name, name_bn AS nameBn FROM machine_categories ORDER BY name ASC'
    );
    const [brands] = await pool.query(
      'SELECT id, machine_category_id AS machineCategoryId, name, slug FROM machine_brands ORDER BY name ASC'
    );

    return sendSuccess(res, {
      data: {
        serviceAreas: areas.map((a) => ({
          ...a,
          latitude: a.latitude !== null ? Number(a.latitude) : null,
          longitude: a.longitude !== null ? Number(a.longitude) : null,
        })),
        serviceCategories: categories,
        machineCategories,
        brands,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Strictly authorized verification document streaming (only owning provider or admin/super_admin)
router.get('/documents/:kind/:docId', authenticate, async (req, res, next) => {
  try {
    const { kind, docId } = req.params;
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);

    let row = null;
    if (kind === 'garage') {
      const [[doc]] = await pool.query(
        `SELECT gd.*, g.owner_user_id AS owner_id
         FROM garage_verification_documents gd
         INNER JOIN garages g ON g.id = gd.garage_id
         WHERE gd.id = ? LIMIT 1`,
        [docId]
      );
      row = doc;
    } else if (kind === 'mechanic') {
      const [[doc]] = await pool.query(
        `SELECT md.*, m.user_id AS owner_id
         FROM mechanic_verification_documents md
         INNER JOIN mechanics m ON m.id = md.mechanic_id
         WHERE md.id = ? LIMIT 1`,
        [docId]
      );
      row = doc;
    } else {
      return next(new AppError('Invalid verification document category.', 400, 'VALIDATION_ERROR'));
    }

    if (!row) return next(new AppError('Verification document not found.', 404, 'DOCUMENT_NOT_FOUND'));
    if (!isAdmin && row.owner_id !== req.user.id) {
      return next(new AppError('Access to private verification documents is strictly forbidden.', 403, 'FORBIDDEN'));
    }

    const safeFile = path.basename(row.file_url);
    const fullPath = path.resolve(privateDocsUploadPath, safeFile);
    if (!fullPath.startsWith(path.resolve(privateDocsUploadPath) + path.sep) || !fs.existsSync(fullPath)) {
      return next(new AppError('Stored document file is missing on server.', 404, 'FILE_MISSING'));
    }

    res.setHeader('Content-Type', row.file_mime || 'application/octet-stream');
    return res.sendFile(fullPath);
  } catch (err) {
    return next(err);
  }
});

export default router;
