# PartsBondhu — Windows Installation & Startup Guide

## 1. Prerequisites
- **OS:** Windows 10 / 11
- **Node.js:** v20+ or v24 LTS (`node -v`)
- **XAMPP:** MariaDB 10.4+ (`C:\xampp\mysql\bin\mysqld.exe`)
- **Browser:** Google Chrome or Microsoft Edge (recommended for Bangla `bn-BD` Web Speech API)

## 2. Install Dependencies
```powershell
cd C:\Users\Niloy\Downloads\PartsBondhu
npm install
npm --prefix backend install
```

## 3. Environment Configuration
```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
```
Edit `backend\.env` and set a strong `JWT_SECRET` (at least 32–64 random characters) and verify:
- `DB_HOST=127.0.0.1`
- `DB_PORT=3306`
- `DB_USER=root`
- `DB_PASSWORD=` (XAMPP default is empty)
- `DB_NAME=partsbondhu_db`
- `TTS_BANGLA_VOICE=bn-BD-PradeepNeural`
- `TTS_ENGLISH_VOICE=en-IN-PrabhatNeural`

## 4. Start XAMPP MariaDB & Run Migrations + Seeds
Start MySQL from the XAMPP Control Panel (or `mysqld.exe`), then run:
```powershell
npm --prefix backend run migrate
npm --prefix backend run seed
npm --prefix backend run seed:bd
```
To safely remove ONLY `demo-bd-*` fixtures without touching real accounts:
```powershell
npm --prefix backend run seed:bd:clean
```

## 5. Run the Full-Stack Application
```powershell
npm run dev:all
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api/v1`
- **Health Check:** `http://localhost:5000/api/v1/health`

## 6. Storage Directories & Backup/Restore
All paths are anchored strictly under `backend/` regardless of the working directory:
- `backend/uploads/` — Public product, avatar, and provider images (`/uploads/...`).
- `backend/private_uploads/` — RBAC-protected verification documents & repair attachments.
- `backend/backups/` — Verified SHA-256 `.sql` dumps plus companion `<backupId>_files/` snapshots containing `uploads/`, `private_uploads/`, and `manifest.json`.

**Restore Procedure:**
1. Restore SQL via Super Admin Dashboard (`RESTORE_LIVE_DATABASE` confirmation phrase) or `mysql -u root partsbondhu_db < backend/backups/<file>.sql` (MariaDB creates an automatic pre-restore safety backup first).
2. Restore companion media by copying `<backupId>_files/uploads/*` back into `backend/uploads/` and `<backupId>_files/private_uploads/*` into `backend/private_uploads/`.

## 7. Troubleshooting XAMPP MariaDB Startup
If XAMPP MariaDB logs `Aria recovery failed` after an unclean shutdown:
1. Back up `C:\xampp\mysql\data\aria_log*` and `C:\xampp\mysql\data\mysql\` first.
2. Remove the corrupt `aria_log*` files from `C:\xampp\mysql\data\`.
3. Repair system Aria tables: `C:\xampp\mysql\bin\aria_chk.exe -r C:\xampp\mysql\data\mysql\*.MAI` (use `-o` if buffer size warning appears, e.g. `proxies_priv.MAI`).
4. Start MySQL again. All `partsbondhu_db` InnoDB tables (`.ibd`) remain intact.
