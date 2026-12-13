import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';

const uploadPath = path.resolve(process.cwd(), env.uploadDir);
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadPath),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '.jpg').replace(/[^.a-zA-Z0-9]/g, '') || '.jpg';
    cb(null, `part-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const allowed = /^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.mimetype || '');
  if (!allowed) {
    return cb(new AppError('Only JPEG, PNG, WebP, or GIF image uploads are allowed.', 400, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
}

export const uploadPartImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max per upload
  },
});
