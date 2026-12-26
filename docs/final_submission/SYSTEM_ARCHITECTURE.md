# PartsBondhu — System Architecture

## 1. Layered Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend Layer (React 18 + Vite 6 + Tailwind CSS)"]
        UI["Pages: Home, Marketplace, Categories, Garages, Mechanics, Book Service, Repair Jobs, Dashboards"]
        MAP["Leaflet + OpenStreetMap (Synced Markers & GPS)"]
        THREE["Three.js Hero & Category SVG Visualizers"]
        VOICE["Browser Web Speech API (bn-BD / en-US Sequential ASR)"]
    end

    subgraph API["Backend REST API (Node.js + Express 4, /api/v1)"]
        MW["Helmet · CORS · Rate Limiter · JWT Auth · 7-Role RBAC · Multer Upload Guard"]
        MOD_MKT["Marketplace Services (Products, Compatibility, Cart, Orders, Shipments, Payments)"]
        MOD_SRV["Service Network (Garages, Mechanics, Discovery, Bookings, Reschedule)"]
        MOD_REP["Repair Management (Job Cards, Tasks, Parts, Estimates, Invoices/PDFKit, Warranties)"]
        MOD_SA["Super Admin CRM (DB CRUD, Immutable Audit Service, SQL+Media Backup)"]
        MOD_AI["Meku AI Service (38-Topic Automotive KB, Slot Extractor, MySQL Grounding)"]
        MOD_TTS["Neural Male TTS (msedge-tts: bn-BD-PradeepNeural / en-IN-PrabhatNeural)"]
    end

    subgraph Storage["Persistence Layer"]
        DB[("MariaDB 10.4.32 (65 Tables · 116 FKs · 2 Audit Triggers)")]
        FS_PUB["backend/uploads/ (Public Product, Avatar & Provider Images)"]
        FS_PRIV["backend/private_uploads/ (RBAC-Protected Docs & Repair Attachments)"]
        BKP["backend/backups/ (SHA-256 SQL Dumps + Media Snapshots)"]
    end

    UI --> MW
    MAP --> MOD_SRV
    VOICE --> MOD_AI
    MW --> MOD_MKT & MOD_SRV & MOD_REP & MOD_SA & MOD_AI
    MOD_AI --> MOD_TTS
    MOD_MKT & MOD_SRV & MOD_REP & MOD_SA & MOD_AI --> DB
    MOD_MKT & MOD_SRV & MOD_SA --> FS_PUB
    MOD_SRV & MOD_REP --> FS_PRIV
    MOD_SA --> BKP
```

## 2. Module Responsibilities
- **Frontend (`src/`):** SPA routing via React Router v6, centralized API wrapper (`src/services/apiClient.js`, `marketplaceApi.js`), auth/marketplace React contexts, Leaflet map sync (`ServiceNetworkMap.jsx`), and Meku chat/voice components (`AiVoiceRecorder.jsx`, `AiAssistantDrawer.jsx`, `MekuCharacter.jsx`).
- **Backend (`backend/src/`):** Clean separation of `routes/`, `controllers/`, `services/`, `models/`, `middleware/`, `validators/`, `utils/`, and `data/automotiveKnowledgeBase.js`.
- **Database (`backend/database/`):** Sequential SQL migrations (`001`–`009`), base seeder (`seed.js`), and idempotent Bangladesh demo seeder (`bdDemoSeed.js`).
- **Storage Anchoring:** All disk paths (`uploads/`, `private_uploads/`, `backups/`) resolve relative to `backend/` via `import.meta.url` regardless of working directory.
