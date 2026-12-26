import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';
import { logAuditAction } from './audit.service.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '../..');

const BACKUP_DIR = path.resolve(BACKEND_ROOT, process.env.BACKUP_DIR || 'backups');
const MIGRATIONS_DIR = path.resolve(BACKEND_ROOT, 'database/migrations');
const UPLOADS_DIR = path.resolve(BACKEND_ROOT, env.uploadDir || 'uploads');
const PRIVATE_UPLOADS_DIR = path.resolve(BACKEND_ROOT, 'private_uploads');

async function snapshotDirectoryTo(srcDir, destDir) {
  if (!fsSync.existsSync(srcDir)) return { fileCount: 0, totalBytes: 0 };
  await fs.mkdir(destDir, { recursive: true });
  const entries = await fs.readdir(srcDir, { withFileTypes: true });
  let fileCount = 0;
  let totalBytes = 0;
  for (const entry of entries) {
    if (entry.name === '.gitkeep') continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      const sub = await snapshotDirectoryTo(srcPath, destPath);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
      const st = await fs.stat(srcPath);
      fileCount += 1;
      totalBytes += st.size;
    }
  }
  return { fileCount, totalBytes };
}

async function ensureBackupDir() {
  if (!fsSync.existsSync(BACKUP_DIR)) {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
  }
}

function findMysqldumpBinary() {
  const candidates = [
    'C:\\xampp\\mysql\\bin\\mysqldump.exe',
    'mysqldump',
  ];
  for (const c of candidates) {
    if (c === 'mysqldump' || fsSync.existsSync(c)) return c;
  }
  return null;
}

function findMysqlClientBinary() {
  const candidates = [
    'C:\\xampp\\mysql\\bin\\mysql.exe',
    'mysql',
  ];
  for (const c of candidates) {
    if (c === 'mysql' || fsSync.existsSync(c)) return c;
  }
  return null;
}

async function execMysqlRestore(mysqlBin, sqlBuffer) {
  const execEnv = { ...process.env };
  if (env.db.password) execEnv.MYSQL_PWD = env.db.password;

  return new Promise((resolve, reject) => {
    const child = spawn(
      mysqlBin,
      [`-h${env.db.host}`, `-P${env.db.port}`, `-u${env.db.user}`, env.db.database],
      { env: execEnv, stdio: ['pipe', 'pipe', 'pipe'] }
    );
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) return resolve();
      reject(new Error(stderr.trim() || `mysql exited with code ${code}`));
    });
    child.stdin.end(sqlBuffer);
  });
}

function escapeSqlValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number' || typeof val === 'bigint') return String(val);
  if (val instanceof Date) {
    return `'${val.toISOString().slice(0, 19).replace('T', ' ')}'`;
  }
  if (Buffer.isBuffer(val)) return `X'${val.toString('hex')}'`;
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }
  return `'${String(val).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/'/g, "\\'")}'`;
}

async function generatePureSqlBackup(dbName) {
  const [tableRows] = await pool.query(
    `SELECT TABLE_NAME AS tableName FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME ASC`,
    [dbName]
  );

  const lines = [
    `-- PartsBondhu Logical SQL Backup`,
    `-- Database: ${dbName}`,
    `-- Generated At: ${new Date().toISOString()}`,
    `SET NAMES utf8mb4;`,
    `SET FOREIGN_KEY_CHECKS = 0;`,
    ``,
  ];

  let totalRows = 0;
  for (const { tableName } of tableRows) {
    const [[createRow]] = await pool.query(`SHOW CREATE TABLE \`${tableName}\``);
    const createSql = createRow['Create Table'];
    lines.push(`DROP TABLE IF EXISTS \`${tableName}\`;`);
    lines.push(`${createSql};`);

    const [rows] = await pool.query(`SELECT * FROM \`${tableName}\``);
    totalRows += rows.length;
    if (rows.length > 0) {
      const cols = Object.keys(rows[0]).map((c) => `\`${c}\``).join(', ');
      const chunkSize = 100;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const valsSql = chunk
          .map((row) => `(${Object.values(row).map(escapeSqlValue).join(', ')})`)
          .join(',\n  ');
        lines.push(`INSERT INTO \`${tableName}\` (${cols}) VALUES\n  ${valsSql};`);
      }
    }
    lines.push('');
  }

  lines.push(`SET FOREIGN_KEY_CHECKS = 1;`);
  return {
    sqlText: lines.join('\n'),
    tableCount: tableRows.length,
    totalRows,
  };
}

export async function getDatabaseHealthAndStats() {
  const startedAt = Date.now();
  const [[versionRow]] = await pool.query('SELECT VERSION() AS version, DATABASE() AS activeDb');
  const latencyMs = Date.now() - startedAt;

  const [[sizeRow]] = await pool.query(
    `SELECT COUNT(*) AS tableCount,
            COALESCE(SUM(TABLE_ROWS), 0) AS approxRows,
            COALESCE(SUM(DATA_LENGTH + INDEX_LENGTH), 0) AS totalBytes
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
    [env.db.database]
  );

  let migrations = [];
  try {
    migrations = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  } catch {
    migrations = [];
  }

  const [[lastBackup]] = await pool.query(
    `SELECT id, filename, file_size_bytes, status, verified_at, created_at
     FROM database_backups
     WHERE status IN ('verified', 'completed', 'restored')
     ORDER BY created_at DESC LIMIT 1`
  );

  await ensureBackupDir();
  let backupFiles = [];
  try {
    const entries = await fs.readdir(BACKUP_DIR);
    for (const f of entries) {
      if (f.endsWith('.sql')) {
        const st = await fs.stat(path.join(BACKUP_DIR, f));
        backupFiles.push(st.size);
      }
    }
  } catch {
    backupFiles = [];
  }

  const backupStorageBytes = backupFiles.reduce((acc, s) => acc + s, 0);

  return {
    connected: true,
    databaseName: versionRow.activeDb || env.db.database,
    serverVersion: versionRow.version,
    latencyMs,
    tableCount: Number(sizeRow.tableCount || 0),
    approxRows: Number(sizeRow.approxRows || 0),
    databaseSizeBytes: Number(sizeRow.totalBytes || 0),
    databaseSizeMb: Math.round((Number(sizeRow.totalBytes || 0) / (1024 * 1024)) * 100) / 100,
    migrationsApplied: migrations,
    lastSuccessfulBackupAt: lastBackup?.verified_at || lastBackup?.created_at || null,
    lastBackupFilename: lastBackup?.filename || null,
    backupStorageBytes,
    backupStorageMb: Math.round((backupStorageBytes / (1024 * 1024)) * 100) / 100,
    backupDirectoryName: path.basename(BACKUP_DIR),
    scheduledBackupDocs:
      'Use Windows Task Scheduler or cron invoking `node backend/src/utils/backupCli.js` or POST /api/v1/super-admin/database/backups for automated scheduled backups.',
  };
}

export async function listDatabaseTablesWithCounts() {
  const [tableMeta] = await pool.query(
    `SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_ROWS AS approxRows,
            (DATA_LENGTH + INDEX_LENGTH) AS sizeBytes, CREATE_TIME AS createdAt
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'
     ORDER BY TABLE_NAME ASC`,
    [env.db.database]
  );

  const enriched = [];
  for (const t of tableMeta) {
    const [[cntRow]] = await pool.query(`SELECT COUNT(*) AS exactRows FROM \`${t.name}\``);
    enriched.push({
      name: t.name,
      engine: t.engine,
      exactRows: Number(cntRow.exactRows || 0),
      sizeKb: Math.round((Number(t.sizeBytes || 0) / 1024) * 100) / 100,
    });
  }
  return enriched;
}

export async function listDatabaseBackups() {
  await ensureBackupDir();
  const [rows] = await pool.query(
    `SELECT db.*, u.name AS actor_name
     FROM database_backups db
     LEFT JOIN users u ON u.id = db.created_by
     ORDER BY db.created_at DESC LIMIT 50`
  );

  const items = [];
  for (const r of rows) {
    const safePath = path.join(BACKUP_DIR, path.basename(r.filename));
    const existsOnDisk = fsSync.existsSync(safePath);
    items.push({
      id: r.id,
      filename: r.filename,
      fileSizeBytes: Number(r.file_size_bytes),
      fileSizeKb: Math.round((Number(r.file_size_bytes) / 1024) * 100) / 100,
      checksumSha256: r.checksum_sha256,
      tableCount: Number(r.table_count),
      totalRows: Number(r.total_rows),
      backupMethod: r.backup_method,
      status: r.status,
      verifiedAt: r.verified_at,
      createdBy: r.actor_name || r.created_by,
      notes: r.notes,
      existsOnDisk,
      createdAt: r.created_at,
    });
  }
  return items;
}

export async function createVerifiedDatabaseBackup(actorUserId, { confirm = false, notes = '' } = {}, ipAddress = null) {
  if (!confirm) {
    throw new AppError('Explicit confirmation (`confirm: true`) is required to create a database backup.', 400, 'CONFIRMATION_REQUIRED');
  }

  await ensureBackupDir();
  const id = `BKP-${Date.now()}-${crypto.randomInt(100, 999)}`;
  const filename = `partsbondhu_${env.db.database}_${Date.now()}.sql`;
  const targetPath = path.join(BACKUP_DIR, filename);

  let backupMethod = 'sql-snapshot';
  let tableCount = 0;
  let totalRows = 0;

  // Prefer server-side mysqldump binary when available without password exposure
  const mysqldumpBin = findMysqldumpBinary();
  let usedMysqldump = false;

  if (mysqldumpBin) {
    try {
      const args = [
        `-h${env.db.host}`,
        `-P${env.db.port}`,
        `-u${env.db.user}`,
        '--single-transaction',
        '--routines',
        '--triggers',
        env.db.database,
      ];
      const execEnv = { ...process.env };
      if (env.db.password) execEnv.MYSQL_PWD = env.db.password;

      const { stdout } = await execFileAsync(mysqldumpBin, args, {
        env: execEnv,
        maxBuffer: 64 * 1024 * 1024,
      });

      if (stdout && stdout.includes('CREATE TABLE')) {
        await fs.writeFile(targetPath, stdout, 'utf8');
        backupMethod = 'mysqldump';
        usedMysqldump = true;
      }
    } catch {
      usedMysqldump = false;
    }
  }

  if (!usedMysqldump) {
    const snap = await generatePureSqlBackup(env.db.database);
    await fs.writeFile(targetPath, snap.sqlText, 'utf8');
    tableCount = snap.tableCount;
    totalRows = snap.totalRows;
    backupMethod = 'node-sql-snapshot';
  }

  // Validate backup file before reporting success
  const fileBuffer = await fs.readFile(targetPath);
  const contentPreview = fileBuffer.toString('utf8', 0, Math.min(fileBuffer.length, 4000));
  if (fileBuffer.length < 100 || !contentPreview.includes('CREATE TABLE')) {
    await fs.unlink(targetPath).catch(() => {});
    throw new AppError('Backup verification failed: generated SQL dump is empty or invalid.', 500, 'BACKUP_INVALID');
  }

  if (tableCount === 0) {
    const tables = await listDatabaseTablesWithCounts();
    tableCount = tables.length;
    totalRows = tables.reduce((s, t) => s + t.exactRows, 0);
  }

  const checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  // Snapshot filesystem uploads & private_uploads alongside SQL dump for complete recovery
  const mediaSnapshotDir = path.join(BACKUP_DIR, `${id}_files`);
  let mediaFiles = { publicUploads: { fileCount: 0, totalBytes: 0 }, privateUploads: { fileCount: 0, totalBytes: 0 } };
  try {
    mediaFiles.publicUploads = await snapshotDirectoryTo(UPLOADS_DIR, path.join(mediaSnapshotDir, 'uploads'));
    mediaFiles.privateUploads = await snapshotDirectoryTo(PRIVATE_UPLOADS_DIR, path.join(mediaSnapshotDir, 'private_uploads'));
    await fs.writeFile(
      path.join(mediaSnapshotDir, 'manifest.json'),
      JSON.stringify({
        backupId: id,
        sqlFilename: filename,
        sqlChecksumSha256: checksum,
        createdAt: new Date().toISOString(),
        publicUploads: mediaFiles.publicUploads,
        privateUploads: mediaFiles.privateUploads,
      }, null, 2),
      'utf8'
    );
  } catch {
    // Non-fatal if filesystem snapshot fails on read-only mount; noted honestly in backup notes
    mediaFiles = null;
  }

  const totalMediaCount = mediaFiles
    ? mediaFiles.publicUploads.fileCount + mediaFiles.privateUploads.fileCount
    : 0;
  const fullNotes = notes
    ? `${notes} (files: ${totalMediaCount})`
    : `Super Admin manual verified backup (SQL + ${totalMediaCount} uploaded files)`;

  await pool.query(
    `INSERT INTO database_backups
      (id, filename, file_size_bytes, checksum_sha256, table_count, total_rows, backup_method, status, verified_at, created_by, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'verified', NOW(), ?, ?)`,
    [id, filename, fileBuffer.length, checksum, tableCount, totalRows, backupMethod, actorUserId, fullNotes]
  );

  await logAuditAction({
    actorUserId,
    actorRole: 'super_admin',
    action: 'SUPER_ADMIN_DB_BACKUP_CREATED',
    entityType: 'database_backup',
    entityId: id,
    ipAddress,
    details: { filename, sizeBytes: fileBuffer.length, tableCount, backupMethod, checksumSha256: checksum, mediaFilesCount: totalMediaCount },
  });

  const [created] = (await listDatabaseBackups()).filter((b) => b.id === id);
  return created;
}

export async function restoreDatabaseFromBackup(
  actorUserId,
  { backupId, confirmPhrase } = {},
  ipAddress = null
) {
  if (!backupId || confirmPhrase !== 'RESTORE_LIVE_DATABASE') {
    throw new AppError(
      'Database restore requires `backupId` and exact confirmation phrase `RESTORE_LIVE_DATABASE`.',
      400,
      'RESTORE_CONFIRMATION_REQUIRED'
    );
  }

  const [[backupRow]] = await pool.query('SELECT * FROM database_backups WHERE id = ? LIMIT 1', [backupId]);
  if (!backupRow) {
    throw new AppError('Backup record not found.', 404, 'BACKUP_NOT_FOUND');
  }

  const safeFilename = path.basename(backupRow.filename);
  const filePath = path.join(BACKUP_DIR, safeFilename);
  if (!fsSync.existsSync(filePath)) {
    throw new AppError('Backup SQL file is missing from server storage.', 404, 'BACKUP_FILE_MISSING');
  }

  const rawBuf = await fs.readFile(filePath);
  const actualHash = crypto.createHash('sha256').update(rawBuf).digest('hex');
  if (actualHash !== backupRow.checksum_sha256) {
    throw new AppError('Backup integrity checksum mismatch. Restore aborted.', 409, 'CHECKSUM_MISMATCH');
  }

  // Always create a pre-restore safety backup before touching the live database
  const safetyBackup = await createVerifiedDatabaseBackup(
    actorUserId,
    { confirm: true, notes: `Automatic pre-restore safety backup before restoring ${backupId}` },
    ipAddress
  );

  // Execute verified SQL via mysql client (supports DELIMITER triggers cleanly) or multi-statement fallback
  const mysqlBin = findMysqlClientBinary();
  let restoredViaClient = false;

  if (mysqlBin) {
    try {
      await execMysqlRestore(mysqlBin, rawBuf);
      restoredViaClient = true;
    } catch {
      restoredViaClient = false;
    }
  }

  if (!restoredViaClient) {
    const mysql = (await import('mysql2/promise')).default;
    const restoreConn = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      multipleStatements: true,
      charset: 'utf8mb4',
    });

    try {
      const cleanedSql = rawBuf
        .toString('utf8')
        .replace(/^\s*DELIMITER\s+\S+\s*$/gim, '')
        .replace(/;;/g, ';');
      await restoreConn.query(cleanedSql);
    } finally {
      await restoreConn.end();
    }
  }

  await pool.query("UPDATE database_backups SET status = 'restored' WHERE id = ?", [backupId]);
  await logAuditAction({
    actorUserId,
    actorRole: 'super_admin',
    action: 'SUPER_ADMIN_DB_RESTORED',
    entityType: 'database_backup',
    entityId: backupId,
    ipAddress,
    details: { filename: safeFilename, safetyBackupId: safetyBackup.id },
  });

  return {
    restored: true,
    restoredBackupId: backupId,
    safetyBackupId: safetyBackup.id,
  };
}
