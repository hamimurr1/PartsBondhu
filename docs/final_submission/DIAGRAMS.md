# PartsBondhu — Academic UML & Process Diagrams

All diagrams accurately reflect the implemented PartsBondhu codebase.

- For **Entity Relationship Diagrams (ERDs)** generated straight from live MariaDB `information_schema`, see [DATABASE_ERD.md](DATABASE_ERD.md).
- For **System Architecture**, see [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md).

---

## 1. Use Case Diagram

```mermaid
flowchart LR
    Customer["Customer"]
    Merchant["Merchant / Seller"]
    Garage["Garage Owner"]
    Mechanic["Mechanic"]
    SuperAdmin["Admin / Super Admin"]

    subgraph Platform["PartsBondhu System"]
        UC1(("Search Parts & Check Compatibility"))
        UC2(("Cart, Checkout & Order Tracking"))
        UC3(("Discover Garages & Mechanics (Map/GPS)"))
        UC4(("Book Service & Approve Estimates"))
        UC5(("Ask Meku AI (Text & Voice)"))
        UC6(("Manage Listings, Stock & Orders"))
        UC7(("Manage Garage Profile, Team & Services"))
        UC8(("Create & Update Repair Job Cards"))
        UC9(("Generate PDF Invoices & Warranties"))
        UC10(("Verify Providers & Manage DB Records"))
        UC11(("View Immutable Audit History & Backups"))
    end

    Customer --> UC1 & UC2 & UC3 & UC4 & UC5
    Merchant --> UC6
    Garage --> UC7 & UC8 & UC9
    Mechanic --> UC8 & UC4
    SuperAdmin --> UC10 & UC11
```

---

## 2. Customer Booking Activity Diagram

```mermaid
flowchart TD
    Start(["Customer opens /garages or /mechanics"]) --> Filter["Filter by City, Area, Service, Vehicle, or GPS"]
    Filter --> Select["Select Garage / Mechanic Profile"]
    Select --> Book["Submit Booking Form (Vehicle, Date, Slot, Problem Photos)"]
    Book --> Valid{"Slot Valid & Conflict-Free?"}
    Valid -- No --> Err["Return 400 / 409 Validation Message"]
    Err --> Book
    Valid -- Yes --> Save["Save Booking (status = pending) & Notify Provider"]
    Save --> Decision{"Provider Decision"}
    Decision -- Reject --> Rej["status = rejected"]
    Decision -- Propose New Time --> Resch["status = reschedule_requested"]
    Resch --> CustResp{"Customer Accepts/Rejects"}
    CustResp -- Accept --> Conf["status = confirmed"]
    CustResp -- Reject --> RejOrKeep["Keep Original or Cancel"]
    Decision -- Accept / Confirm --> Conf
    Conf --> End(["Ready for Repair Job Card Creation"])
```

---

## 3. Garage Repair Workflow Activity Diagram

```mermaid
flowchart TD
    A(["Accepted / Confirmed Booking"]) --> B["Click Create Job Card (Direct or Repairs Tab)"]
    B --> C["Record Inspection Checklist, Notes & Diagnosis"]
    C --> D["Add Repair Tasks, Required Parts & Labour Charges"]
    D --> E{"Parts Needed from Marketplace?"}
    E -- Yes --> F["Order Parts via PartsBondhu Marketplace"]
    F --> G["Track Arrival & Mark Installed"]
    E -- No --> H["Create / Revise Estimate"]
    G --> H
    H --> I["Send Estimate to Customer (estimate_pending)"]
    I --> J{"Customer Decision"}
    J -- Reject / Revise --> H
    J -- Approve --> K["status = approved → in_progress"]
    K --> L["Complete Tasks & Quality Check"]
    L --> M["Generate Invoice (PDFKit) & Record Payment"]
    M --> N["Issue Repair/Parts Warranty & Close Job Card"]
```

---

## 4. Repair Job Card Sequence Diagram

```mermaid
sequenceDiagram
    participant C as Customer
    participant G as Garage Owner
    participant API as Express API (/api/v1)
    participant DB as MariaDB (partsbondhu_db)

    G->>API: POST /repair-jobs { bookingId, assignedMechanicId }
    API->>DB: Verify RBAC & booking status; INSERT repair_job_cards
    DB-->>API: job_card_id (PB-JC-...)
    API-->>G: 201 Created

    G->>API: PATCH /repair-jobs/:id/diagnosis
    G->>API: POST /repair-jobs/:id/parts & /labour
    G->>API: POST /repair-jobs/:id/estimates
    G->>API: POST /repair-estimates/:estId/send
    API->>DB: Notify Customer (estimate_pending)

    C->>API: POST /repair-estimates/:estId/respond { decision: "approve" }
    API->>DB: UPDATE estimate & job_card -> approved

    G->>API: PATCH /repair-jobs/:id/status { status: "in_progress" -> "completed" }
    G->>API: POST /repair-jobs/:id/invoices
    API->>DB: INSERT repair_invoices & items
    C->>API: GET /repair-invoices/:invId/pdf
    API-->>C: application/pdf Invoice Stream
```

---

## 5. Meku AI Interaction & Sequential Voice Sequence Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Meku UI + AiVoiceRecorder
    participant ASR as Browser Web Speech API (bn-BD / en-US)
    participant API as Express API (/api/v1/ai)
    participant KB as Automotive KB (38 Topics)
    participant DB as MariaDB (partsbondhu_db)
    participant TTS as msedge-tts (PradeepNeural / PrabhatNeural)

    U->>FE: Click Mic or Type Symptom / Part Query
    opt Voice Input Selected
        FE->>ASR: start() [bn-BD or en-US]
        ASR-->>FE: Final Transcript (or honest ASR error)
    end
    FE->>API: POST /ai/chat { message, inquiryState, language }
    API->>DB: Load saved default vehicle (if authenticated)
    API->>KB: Match activeTopicId follow-up or new symptom topic
    KB-->>API: 8-point structured answer + safety warnings + spokenText
    API->>DB: Query live matching garages, mechanics & compatible parts
    API-->>FE: Structured reply + recommendations + updatedInquiry
    FE->>API: POST /ai/tts { text: spokenText, lang: "bn-BD"|"en" }
    API->>TTS: Synthesize male neural MP3
    TTS-->>API: audio/mpeg buffer
    API-->>FE: Stream MP3 (detect autoplay block -> Replay button)
    FE-->>U: Display text + Play spoken audio (Stop/Interrupt supported)
```
