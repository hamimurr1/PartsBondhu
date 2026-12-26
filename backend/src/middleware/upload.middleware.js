import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '../..');

// Always anchor relative storage directories to backend/ regardless of process.cwd().
// Absolute paths (e.g. Railway persistent volume mounts like /data/uploads) resolve as-is.
const uploadPath = path.resolve(BACKEND_ROOT, env.uploadDir);
const avatarUploadPath = path.join(uploadPath, 'avatars');
const providerMediaUploadPath = path.join(uploadPath, 'providers');
const privateUploadRoot = path.resolve(BACKEND_ROOT, env.privateUploadDir);
const privateDocsUploadPath = path.join(privateUploadRoot, 'provider-docs');
const repairAttachmentsUploadPath = path.join(privateUploadRoot, 'repair-attachments');

for (const dir of [uploadPath, avatarUploadPath, providerMediaUploadPath, privateDocsUploadPath, repairAttachmentsUploadPath]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const MIME_TO_SAFE_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
};

function createSafeStorage(destDir, prefix = 'part') {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destDir),
    filename: (_req, file, cb) => {
      // Never trust browser-supplied filenames or extensions
      const safeExt = MIME_TO_SAFE_EXT[(file.mimetype || '').toLowerCase()] || '.bin';
      cb(null, `${prefix}-${crypto.randomUUID()}${safeExt}`);
    },
  });
}

function partFileFilter(_req, file, cb) {
  const allowed = /^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.mimetype || '');
  if (!allowed) {
    return cb(new AppError('Only JPEG, PNG, WebP, or GIF image uploads are allowed.', 400, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
}

function avatarFileFilter(_req, file, cb) {
  const allowed = /^image\/(jpeg|jpg|png|webp)$/i.test(file.mimetype || '');
  if (!allowed) {
    return cb(new AppError('Profile pictures must be JPG, JPEG, PNG, or WebP images.', 400, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
}

function verificationDocFileFilter(_req, file, cb) {
  const allowed = /^(image\/(jpeg|jpg|png|webp)|application\/pdf)$/i.test(file.mimetype || '');
  if (!allowed) {
    return cb(new AppError('Verification documents must be JPG, PNG, WebP, or PDF.', 400, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
}

export const uploadPartImage = multer({
  storage: createSafeStorage(uploadPath, 'part'),
  fileFilter: partFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
});

export const uploadAvatarImage = multer({
  storage: createSafeStorage(avatarUploadPath, 'avatar'),
  fileFilter: avatarFileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max for avatars
  },
});

export const uploadProviderMedia = multer({
  storage: createSafeStorage(providerMediaUploadPath, 'prov'),
  fileFilter: avatarFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max for garage logos, covers, mechanic photos & problem photos
  },
});

export const uploadVerificationDoc = multer({
  storage: createSafeStorage(privateDocsUploadPath, 'vdoc'),
  fileFilter: verificationDocFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max for verification docs
  },
});

export const uploadRepairAttachment = multer({
  storage: createSafeStorage(repairAttachmentsUploadPath, 'rep'),
  fileFilter: verificationDocFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max for before/after repair & diagnostic attachments
  },
});

export {
  uploadPath,
  avatarUploadPath,
  providerMediaUploadPath,
  privateDocsUploadPath,
  repairAttachmentsUploadPath,
};
