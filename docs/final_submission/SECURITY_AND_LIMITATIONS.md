# PartsBondhu — Security Controls & Honest Limitations

## 1. Implemented Security Controls
- **Authentication & Password Storage:** Passwords hashed with `bcryptjs`; JWT tokens signed server-side using `env.jwt.secret` and verified on every protected request. No password hashes are returned by APIs.
- **7-Role RBAC:** Strict role middleware guards `customer`, `merchant`, `individual_seller`, `garage_owner`, `mechanic`, `admin`, and `super_admin` routes. Unverified providers (`draft`/`pending`/`rejected`/`suspended`) cannot appear publicly.
- **First-Login Super Admin Lock:** Accounts with `must_change_password = 1` are blocked with `403 PASSWORD_CHANGE_REQUIRED` on write mutations until password rotation is completed.
- **SQL Injection Prevention:** All database queries use parameterized placeholders (`?`) via `mysql2/promise`.
- **Upload Security:** Multer enforces MIME & size caps; `validateUploadedImageContent` inspects magic bytes; filenames are randomized with `crypto.randomUUID()`; Super Admin product images accept verified `JPG/JPEG` only; old local uploads are cleaned safely within the anchored storage root.
- **Private Document Authorization:** Verification docs & repair attachments live in `backend/private_uploads/` (not publicly served) and stream only to owning participants or admins with `X-Content-Type-Options: nosniff`.
- **Immutable Audit Logs:** `audit_logs` enforces append-only history at three layers — UI read-only feed, REST `403 AUDIT_IMMUTABLE` on `PUT`/`PATCH`/`DELETE`, and MariaDB triggers (`trg_audit_logs_no_update`, `trg_audit_logs_no_delete`).
- **HTTP Hardening:** Helmet headers, configured CORS origins, and write-endpoint rate limiting.
- **Backup Integrity:** Backups verify non-empty SQL containing `CREATE TABLE`, record SHA-256 checksums, capture companion media snapshots (`<backupId>_files/`), abort restore on checksum mismatch, and always create a pre-restore safety backup first.
- **Zero Hardcoded Secrets:** All keys use `.env` placeholders in `.env.example` / `backend/.env.example`.

## 2. External Provider Dependencies (Not Configured Locally)
| Capability | Status | Required Configuration |
|---|---|---|
| Live Payment Gateways (bKash / Nagad / SSLCommerz) | **Sandbox / Ledger Only** | Merchant live API credentials |
| Live Courier API Dispatch (Steadfast / RedX / Pathao) | **Sandbox / Manual Mode** | `STEADFAST_API_KEY`, `REDX_API_TOKEN` |
| SMTP Email Delivery (Password reset / alerts) | **Dev Log / Preview Mode** | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` |
| Firebase Cloud Messaging (Push Notifications) | **In-App DB Only** | `FCM_SERVICE_ACCOUNT_JSON` |
| Cloud ML Vision Part Identification | **Upload Only / Awaiting Key** | `GEMINI_API_KEY` or `OPENAI_API_KEY` + `AI_VISION_PROVIDER` |
| Cloud ASR Endpoint (`/api/v1/ai/speech-to-text`) | **Placeholder Contract** | External ASR provider key |

## 3. Known Limitations
1. **Sequential Voice (Not Full-Duplex):** Meku supports sequential turn-based voice (`listen → transcribe → reply → speak aloud`). Browser `bn-BD` speech recognition depends on Chrome/Edge + internet + microphone permission; when denied or unavailable, Meku honestly displays an actionable error rather than silently fabricating text.
2. **Database Backup Scope:** `backend/backups/` stores local server snapshots (SQL + copied uploads). For production disaster recovery, snapshots should also be replicated off-site.
3. **Production Deployment Hardening:** Before deploying publicly, replace `JWT_SECRET` with a 64+ character random secret, set `NODE_ENV=production`, enable HTTPS (required by browsers for GPS & Microphone APIs on non-localhost origins), and remove/disable demo seed accounts.
4. **Legacy Missing Avatar Files:** Read-only Railway audit (`2026-12-28`) found **24 of 27** `users.avatar_url` local references missing on `/data/uploads/avatars/` (mostly historical test accounts); `6/6` local `product_images` references exist cleanly.
