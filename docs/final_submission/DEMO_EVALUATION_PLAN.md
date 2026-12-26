# PartsBondhu — Academic Evaluation Demonstration Plan (5–10 Minutes)

> **Security Notice:** The demo accounts below are **development-only sample fixtures** seeded by `npm run seed:bd`. Do **NOT** use them in production, and **do not hardcode or expose real Super Admin passwords** in documentation. To create a temporary evaluator Super Admin account locally if needed, run `npm --prefix backend run bootstrap:super-admin`.

---

## Development-Only Demo Accounts
| Role | Email | Demo Password | Purpose |
|---|---|---|---|
| **Customer** | `tanvirul.cust.demo@partsbondhu.test` | `DemoPass@2026` | Browse, cart, booking, estimate approval, Meku saved vehicle (`Toyota Axio`) |
| **Merchant** | `rahman.merchant.demo@partsbondhu.test` | `DemoPass@2026` | Manage parts inventory & orders |
| **Garage Owner** | `rahman.garage.demo@partsbondhu.test` | `DemoPass@2026` | `Rahman Auto Care` — bookings, direct job card creation, estimates, invoices |
| **Mechanic** | `rakib.mech.demo@partsbondhu.test` | `DemoPass@2026` | Assigned bookings & repair job card updates |
| **Super Admin** | *(use your own rotated `admin1` / `admin2` or `bootstrap:super-admin`)* | *(private — not printed)* | DB Management CRM, image upload, audit history, backups |

---

## 7-Minute Live Presentation Script

### Minute 0–1: Home, 3D Hero & Multi-Vendor Marketplace
- Open `http://localhost:5173/` → briefly show the PartsBondhu navigation and hero.
- Open `http://localhost:5173/marketplace` → filter by **Toyota**, open **Toyota Axio Engine Oil Filter (DEMO)** (`/product/demo-bd-prod-01`) → highlight BDT price, stock status, category visualizer, and verified compatibility table.

### Minute 1–3: Garage & Mechanic Discovery (Live Map + Sync)
- Open `http://localhost:5173/garages` → point out **13 active garages**, **DEMO / SAMPLE** badges, price ranges, opening hours, **Garages / Mechanics** tabs, and **Map + List** toggle.
- Click the **Dhaka Car Clinic** card → show highlight + synchronized Leaflet map popup.
- Filter area by **Gulistan** (1 result) and city by **Cumilla** (1 result), then click **Reset All Filters**.
- Switch to **Mechanics** tab (`/mechanics`) → highlight **17 active mechanics** with **associated garage** links (`Rahman Auto Care`, `Dhaka Car Clinic`, etc.) and independent specialists.

### Minute 3–5: Booking → Direct Job Card → Invoice Flow
- Log in at `http://localhost:5173/login` as **Garage Owner** (`rahman.garage.demo@partsbondhu.test` / `DemoPass@2026`).
- Open `http://localhost:5173/garage-dashboard?tab=bookings` → show booking statuses, reschedule controls, and direct **Open Job Card (PB-JC-BD201)** / **Create Job Card** button.
- Click **Open Job Card** → show diagnosis, linked parts (`Ignition Coil`, `Oil Filter`), labour, estimate total (`৳5,430`), and status history.
- Log in as **Customer** (`tanvirul.cust.demo@partsbondhu.test` / `DemoPass@2026`) → open `/customer-dashboard?tab=repairs` to show customer visibility & vehicle history link.

### Minute 5–6.5: Meku Automotive Intelligence & Voice Conversation
- Open `http://localhost:5173/ai-assistant`.
- Demo **Scenario A:** Send `"Amar gari start hocche na."` → show 8-point troubleshooting + follow-up questions (lights, clicking sound, unused duration) + live garages/mechanics.
- Demo **Scenario B:** Send `"গাড়ি গরম হয়ে যাচ্ছে।"` → highlight the urgent warning: **never open a hot radiator cap!**
- Demo **Scenario D:** Send `"Amar car er jonno brake pad lagbe."` → show Meku refuses to guess compatibility and asks for make/model/year.
- Click the **Mic button** → show **বাংলা (bn-BD) / English** toggles, **Sequential Voice** indicator, and live **Play / Replay** male Bangla voice (`bn-BD-PradeepNeural`).

### Minute 6.5–8: Super Admin Database Management & Immutable Audit History
- Log in with your rotated `super_admin` account → open `http://localhost:5173/super-admin`.
- Show record-card CRM tabs (`Products`, `Garages`, `Mechanics`, `Users`, `Merchants`, `Bookings`, `Orders`), edit preview, **Audit History** (read-only append-only feed backed by MariaDB triggers), and **Platform Operations → Backups** (SQL + uploaded media snapshot).

---

## Live Demo Recovery Procedure
- **If MySQL won't start:** Check XAMPP Control Panel; if `Aria recovery failed`, follow Step 7 in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md).
- **If Microphone / Bangla ASR fails during demo:** Click **Insert Sample Query** inside the voice panel (explicitly labeled as sample text), switch to **English ASR**, or type/click the suggested prompt chips — Meku's text response and neural TTS (`bn-BD-PradeepNeural`) remain available.
- **If Browser blocks audio autoplay:** Click **Play / Replay** directly on Meku's message card (browser user-gesture unlock).
