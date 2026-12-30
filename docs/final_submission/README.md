# PartsBondhu — Final Academic Submission Package

**PartsBondhu** is a Bangladesh-focused automotive spare-parts discovery platform, multi-vendor marketplace, garage & mechanic service network, digital repair management system, and bilingual (Bangla / Banglish / English) automotive assistant (**Meku**).

---

## Key Modules Implemented
1. **Multi-Vendor Spare Parts Marketplace** — 10 standardized automotive categories, vehicle fitment compatibility, OEM search, low/out-of-stock guards, cart, checkout, order tracking, and sandbox payment tracking.
2. **Garage & Mechanic Service Network** — Verified provider registration & admin approval, interactive Leaflet OpenStreetMap synchronized with listing cards, live GPS distance sorting, Bangladesh coverage across Dhaka (`Mirpur`, `Mohammadpur`, `Dhanmondi`, `Uttara`, `Jatrabari`, `Gulistan`, `Mohakhali`, `Dholai Khal`), `Narsingdi`, `Gazipur`, `Narayanganj`, `Cumilla`, and `Chattogram`.
3. **Service Booking & Digital Repair Management** — Booking acceptance/rejection/rescheduling, mechanic assignment, direct **Create Job Card** workflow from accepted bookings, inspection/diagnosis, tasks, parts ordering from marketplace, labour charges, estimates with customer approval, PDFKit invoices, payments, warranties, and vehicle repair history.
4. **Meku Automotive Intelligence & Voice Assistant** — 38 structured troubleshooting topics across 7 vehicle categories (8 safety-first sections per answer), Bangla/Banglish/English follow-up narrowing, saved-vehicle context, live MySQL parts & garage recommendations, browser `SpeechRecognition` sequential voice input, and live neural male TTS (`bn-BD-PradeepNeural` / `en-IN-PrabhatNeural`).
5. **Super Admin Database Management CRM & Immutable Audit History** — Record-card CRUD across Products, Garages, Mechanics, Users, Merchants, Bookings, and Orders; JPG/JPEG image replacement; append-only `audit_logs` protected by REST (`403`) and MariaDB triggers; verified SQL + filesystem uploads backup and restore.

---

## Technology Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS 3, React Router 6, Framer Motion, Three.js, Recharts, Leaflet + OpenStreetMap, Lucide Icons.
- **Backend:** Node.js (ESM), Express 4, MySQL2 (`mysql2/promise`), JWT, bcryptjs, Helmet, CORS, Multer, PDFKit, `msedge-tts`.
- **Database:** Local XAMPP MariaDB 10.4.32; Railway production MariaDB 10.11.20 (`InnoDB`, `utf8mb4`, **66 tables**, **782 columns**, **116 foreign keys**, **10 migrations**, **2 immutable audit triggers**).

---

## Quick Start (Windows + XAMPP)
See full instructions in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md).

```powershell
# 1. Install dependencies
npm install
npm --prefix backend install

# 2. Configure environment files from safe templates
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env

# 3. Start XAMPP MariaDB, then run migrations & idempotent seeds
npm --prefix backend run migrate
npm --prefix backend run seed
npm --prefix backend run seed:bd

# 4. Run full stack (Frontend :5173 + Backend :5000)
npm run dev:all

# 5. Verification commands
npm --prefix backend test
npm run build
```

---

## Submission Package Index (`docs/final_submission/`)
- [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) — Problem statement, objectives, scope, and solution.
- [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) — Full architecture and component design.
- [DIAGRAMS.md](DIAGRAMS.md) — Use Case, Architecture, Booking Activity, Repair Activity, Job Card Sequence, and Meku AI Sequence Mermaid diagrams.
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) — Actual MariaDB schema (66 tables, 10 migrations, local snapshot row counts).
- [DATABASE_ERD.md](DATABASE_ERD.md) — Actual schema ER diagrams and all 116 foreign key relationships.
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) — REST endpoints, authentication, and RBAC matrix.
- [USER_GUIDE.md](USER_GUIDE.md) — Guides for all platform roles.
- [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) — Local Windows setup and recovery guide.
- [DEMO_EVALUATION_PLAN.md](DEMO_EVALUATION_PLAN.md) — 5–10 minute live evaluation script & dev demo credentials.
- [SECURITY_AND_LIMITATIONS.md](SECURITY_AND_LIMITATIONS.md) — Security controls, external dependencies, and honest limitations.
- [TEST_REPORT.md](TEST_REPORT.md) — Exact automated test, build, backup, and Chromium QA results.
- [FINAL_COMPLETION_REPORT.md](FINAL_COMPLETION_REPORT.md) — Feature-by-feature verified completion matrix.
- `screenshots/` — Real application screenshots from desktop & mobile Chromium.
