import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEV_FALLBACK_JWT_SECRET = 'partsbondhu_dev_fallback_secret_change_me';
const nodeEnv = process.env.NODE_ENV || 'development';
const rawJwtSecret = (process.env.JWT_SECRET || '').trim();

if (nodeEnv === 'production') {
  if (
    !rawJwtSecret ||
    rawJwtSecret === DEV_FALLBACK_JWT_SECRET ||
    rawJwtSecret.startsWith('REPLACE_WITH_') ||
    rawJwtSecret.length < 32
  ) {
    throw new Error(
      '[PartsBondhu Security] JWT_SECRET must be set to a strong non-placeholder secret (at least 32 characters) when NODE_ENV=production.'
    );
  }
}

function buildDbSslConfig() {
  const sslEnabled = String(process.env.DB_SSL || '').trim().toLowerCase() === 'true';
  if (!sslEnabled) return undefined;

  const rejectUnauthorized =
    String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').trim().toLowerCase() !== 'false';
  const sslConfig = { rejectUnauthorized };
  const rawCa = (process.env.DB_SSL_CA || '').trim();

  if (rawCa) {
    if (rawCa.includes('BEGIN CERTIFICATE')) {
      sslConfig.ca = rawCa.replace(/\\n/g, '\n');
    } else if (fs.existsSync(rawCa)) {
      sslConfig.ca = fs.readFileSync(rawCa, 'utf8');
    }
  }
  return sslConfig;
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  db: {
    host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
    user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
    password: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? '',
    database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'partsbondhu_db',
    ssl: buildDbSslConfig(),
  },
  jwt: {
    secret: rawJwtSecret || DEV_FALLBACK_JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  privateUploadDir: process.env.PRIVATE_UPLOAD_DIR || 'private_uploads',
  backupDir: process.env.BACKUP_DIR || 'backups',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  tts: {
    banglaVoice: process.env.TTS_BANGLA_VOICE || 'bn-BD-PradeepNeural',
    englishVoice: process.env.TTS_ENGLISH_VOICE || 'en-IN-PrabhatNeural',
  },
};
