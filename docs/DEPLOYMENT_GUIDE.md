# PartsBondhu — Production Deployment Guide (Vercel + Railway)

**Target Architecture**
- **Frontend:** Vercel (React 18 + Vite 6 SPA, default `*.vercel.app` domain initially)
- **Backend API:** Railway (Node.js Express REST API, default `*.up.railway.app` domain initially)
- **Database:** Railway-hosted **MariaDB 10.11** Docker container with a **persistent volume**
- **File Storage:** Single Railway persistent volume mounted on the backend service at `/data`

> **Important Operational Caveat:** A Railway-hosted MariaDB 10.11 container is **self-managed**, not a fully managed HA cloud database (no automatic point-in-time recovery, automated failover, or managed multi-region backups). Schedule regular **off-volume** backups (both SQL dumps and `/data` upload archives).

---

## 1. MariaDB 10.11 Compatibility Findings

All 10 migrations (`001_initial_schema.sql` through `010_repair_provider_roles.sql`) were audited against MariaDB 10.11:

| Feature / SQL Syntax | Where Used | MariaDB 10.11 | MySQL 8.0 |
| --- | --- | :---: | :---: |
| `ADD COLUMN IF NOT EXISTS` / `ADD INDEX IF NOT EXISTS` | `002`, `003`, `004`, `008` | **Supported** | Unsupported (breaks) |
| `CREATE TRIGGER ... SIGNAL SQLSTATE '45000'` | `009_immutable_audit_triggers.sql` (`audit_logs`) | **Supported** | Supported |
| `ENUM(...)` columns | `users.role`, `garages.verification_status`, `notifications.type`, etc. | **Supported** | Supported |
| `LONGTEXT ... CHECK (json_valid(...))` | `garages`, `mechanics`, `products` JSON arrays | **Supported** | Different (`JSON`) |
| `utf8mb4` / `utf8mb4_unicode_ci` | All 66 tables | **Supported** | Supported |
| `schema_migrations` tracking table | `backend/database/migrate.js` | **Supported** | Supported |
| `DB_SSL` TLS connections (`mysql2`) | `backend/src/config/db.js`, `migrate.js` | **Supported** | Supported |

### Critical `sql_mode` Note (Local XAMPP 10.4 vs Railway MariaDB 10.11)
- Local XAMPP MariaDB 10.4 runs **without** `STRICT_TRANS_TABLES` (`IGNORE_SPACE,NO_ZERO_IN_DATE,NO_ZERO_DATE,NO_ENGINE_SUBSTITUTION`).
- MariaDB 10.11 defaults to **strict mode** (`STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION`).
- Existing local `partsbondhu_db` still holds:
  - `549` historical `notifications` rows with `type = ''` (from prior re-runs of `005` before `schema_migrations` was added)
  - `1` pre-existing `mechanic_skills` row (`mskill-03`) with `pricing_type = ''`
- When importing a local dump into MariaDB 10.11, keep `--single-transaction --routines --triggers` and review whether those legacy blank-enum rows should be cleaned in a dedicated copy/import step (or imported with session `sql_mode` disabled only for the import command). **Do not alter local `partsbondhu_db` without a backup first.**

---

## 2. Railway Setup (Manual Dashboard Steps)

### Service A: MariaDB 10.11 Container
1. Create a new Railway project (`partsbondhu-production`).
2. Click **New Service → Docker Image** → enter `mariadb:10.11`.
3. Add a **Persistent Volume** mounted at: `/var/lib/mysql`
4. Set these variables in the MariaDB service dashboard (generate strong random passwords — **never** paste them in chat):
   - `MARIADB_DATABASE=partsbondhu_db`
   - `MARIADB_USER=partsbondhu_app`
   - `MARIADB_PASSWORD=<strong-random-password>`
   - `MARIADB_ROOT_PASSWORD=<strong-random-root-password>`
5. Keep MariaDB on **private networking only** (`mariadb.railway.internal:3306`) — do not expose port `3306` publicly unless temporarily needed for initial import.
6. Set `TZ=Asia/Dhaka` if you want container timestamps aligned with BST.

### Service B: Express Backend API
1. Click **New Service → GitHub Repo** → select `hamimurr1/PartsBondhu`.
2. Set **Root Directory** to: `backend`
3. Railway will automatically pick up [backend/railway.json](../backend/railway.json) (`startCommand: npm start`, `healthcheckPath: /api/v1/health`).
4. Add a **Persistent Volume** mounted at: `/data`
5. Configure these **Environment Variables** in Railway (using private networking reference for DB):
   ```env
   NODE_ENV=production
   PORT=5000
   CORS_ORIGIN=https://<your-vercel-app>.vercel.app

   DB_HOST=${{MariaDB.RAILWAY_PRIVATE_DOMAIN}}
   DB_PORT=3306
   DB_USER=partsbondhu_app
   DB_PASSWORD=<same-as-MARIADB_PASSWORD>
   DB_NAME=partsbondhu_db
   DB_SSL=false
   # Enable DB_SSL=true (+ DB_SSL_CA or DB_SSL_REJECT_UNAUTHORIZED=false) only if TLS is enabled on your DB container.

   JWT_SECRET=<generate-64-char-hex-secret>
   JWT_EXPIRES_IN=7d

   UPLOAD_DIR=/data/uploads
   PRIVATE_UPLOAD_DIR=/data/private_uploads
   BACKUP_DIR=/data/backups

   TTS_BANGLA_VOICE=bn-BD-PradeepNeural
   TTS_ENGLISH_VOICE=en-IN-PrabhatNeural
   ```
   *(Optional external providers — leave blank until ready: `OPENAI_API_KEY`, `GEMINI_API_KEY`, `AI_VISION_PROVIDER`, `CLOUDINARY_*`, `SMTP_*`, `FCM_SERVICE_ACCOUNT_JSON`, `STEADFAST_*`, `REDX_*`.)*
6. Note on **strict `JWT_SECRET` guard**: In `NODE_ENV=production`, the backend refuses to start if `JWT_SECRET` is missing, a placeholder, or shorter than 32 characters.
7. Generate a 64-char secret locally without exposing it:
   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```
8. Generate a public domain under **Settings → Networking → Generate Domain** (gives `https://<service>.up.railway.app`).

---

## 3. Vercel Setup (Frontend)

1. Import GitHub repo `hamimurr1/PartsBondhu` into Vercel.
2. Root Directory: `.` (repository root). Vercel reads [vercel.json](../vercel.json) automatically (`npm run build` → `dist/`, SPA rewrite `/(.*) -> /index.html`).
3. Set **Environment Variables** in Vercel **before** deploying (do **not** upload local `dist/` which has `localhost` baked in):
   ```env
   VITE_API_BASE_URL=https://<your-railway-backend>.up.railway.app/api/v1
   VITE_TTS_PROVIDER=edge-neural
   VITE_TTS_BANGLA_VOICE=bn-BD-PradeepNeural
   VITE_TTS_ENGLISH_VOICE=en-IN-PrabhatNeural
   ```
4. Deploy and copy the generated `https://<project>.vercel.app` URL into Railway's `CORS_ORIGIN` variable (no trailing slash; comma-separate multiple allowed origins).

---

## 4. Safe Local Backup & Restore Procedures (Pre-Migration)

### A. Create a Verified Local SQL Backup (Read-Only on XAMPP `partsbondhu_db`)
```powershell
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
C:\xampp\mysql\bin\mysqldump.exe -h 127.0.0.1 -P 3306 -u root --single-transaction --routines --triggers --hex-blob --default-character-set=utf8mb4 --set-gtid-purged=OFF partsbondhu_db > "backend\backups\pre_prod_$stamp.sql"
```
Verify the dump is non-empty and ends with `-- Dump completed`.

### B. Archive Both Public & Private Uploads
```powershell
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
tar -czf "backend\backups\pre_prod_uploads_$stamp.tar.gz" -C backend uploads private_uploads
```

### C. Restore Procedure (Staging / Production Recovery)
```bash
# 1. Restore SQL dump into target database
mysql -h <host> -P <port> -u <user> -p partsbondhu_db < pre_prod_<stamp>.sql

# 2. Restore public & private uploads into Railway volume (/data)
mkdir -p /data/uploads /data/private_uploads /data/backups
tar -xzf pre_prod_uploads_<stamp>.tar.gz -C /data
```
*(Remember to also verify `triggers` exist afterward: `SHOW TRIGGERS FROM partsbondhu_db;` should list `trg_audit_logs_no_update` and `trg_audit_logs_no_delete`.)*

---

## 5. Required Production Verification Checklist (Phase 6 — After Deploy)
- [ ] `GET https://<railway-backend>/api/v1/health` returns `200 OK` with `"database": "partsbondhu_db"`.
- [ ] `https://<vercel-app>/` loads cleanly with zero `localhost` references in JS bundle.
- [ ] Refreshing nested SPA routes (e.g., `/garages`, `/mechanics`, `/ai-assistant`, `/super-admin`) returns `200 OK` (no 404).
- [ ] Uploads written to `/data/uploads` and `/data/private_uploads` survive a backend container restart.
- [ ] Off-volume backup copy stored safely outside Railway.
