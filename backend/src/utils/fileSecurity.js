import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError } from './apiResponse.js';

export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }

  // GIF: GIF87a / GIF89a
  const hdr6 = buffer.subarray(0, 6).toString('ascii');
  if (hdr6 === 'GIF87a' || hdr6 === 'GIF89a') {
    return { ext: '.gif', mime: 'image/gif' };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: '.pdf', mime: 'application/pdf' };
  }

  return null;
}

export async function validateUploadedImageContent(
  file,
  { allowGif = false, allowPdf = false, maxBytes = 2 * 1024 * 1024 } = {}
) {
  if (!file || !file.path) return null;

  try {
    const stat = await fs.stat(file.path);
    if (stat.size <= 0 || stat.size > maxBytes) {
      throw new AppError(
        `Uploaded file must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))}MB.`,
        400,
        'INVALID_IMAGE_SIZE'
      );
    }

    const fh = await fs.open(file.path, 'r');
    const buf = Buffer.alloc(16);
    try {
      await fh.read(buf, 0, 16, 0);
    } finally {
      await fh.close();
    }

    const sig = detectImageSignature(buf);
    if (!sig || (!allowGif && sig.mime === 'image/gif') || (!allowPdf && sig.mime === 'application/pdf')) {
      throw new AppError(
        allowPdf
          ? 'Invalid file content. Only real JPG, PNG, WebP, or PDF verification files are permitted.'
          : 'Invalid or unsafe image file content. Only real JPG, JPEG, PNG, or WebP images are permitted.',
        400,
        'INVALID_IMAGE_CONTENT'
      );
    }

    return sig;
  } catch (err) {
    // Always delete rejected / unsafe uploads from disk immediately
    await fs.unlink(file.path).catch(() => {});
    if (err instanceof AppError) throw err;
    throw new AppError('Failed to verify uploaded image integrity.', 400, 'INVALID_IMAGE_CONTENT');
  }
}

export async function safeDeleteLocalUpload(publicUrl, uploadBaseDir) {
  if (!publicUrl || !String(publicUrl).startsWith('/uploads/')) return;
  try {
    const rel = String(publicUrl).replace(/^\/uploads\//, '');
    const resolvedBase = path.resolve(uploadBaseDir);
    const target = path.resolve(resolvedBase, rel);
    if (!target.startsWith(resolvedBase + path.sep)) return;
    await fs.unlink(target).catch(() => {});
  } catch {
    // Ignore cleanup miss
  }
}
