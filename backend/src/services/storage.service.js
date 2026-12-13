import { env } from '../config/env.js';

/**
 * Extensible Storage Abstraction:
 * - Default local upload path (`uploads/<filename>`)
 * - Ready for Cloudinary upload when CLOUDINARY_CLOUD_NAME, API_KEY, and API_SECRET are supplied in backend `.env`
 */
export async function processUploadedPartImage(file) {
  if (!file) return null;

  const isCloudinaryConfigured =
    Boolean(env.cloudinary.cloudName) &&
    Boolean(env.cloudinary.apiKey) &&
    Boolean(env.cloudinary.apiSecret);

  if (isCloudinaryConfigured) {
    // Hook ready for Cloudinary SDK upload in Phase 2 when account keys are provided
    return {
      provider: 'local-with-cloudinary-hook',
      url: `/uploads/${file.filename}`,
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  return {
    provider: 'local-multer',
    url: `/uploads/${file.filename}`,
    originalName: file.originalname,
    size: file.size,
    mimetype: file.mimetype,
  };
}
