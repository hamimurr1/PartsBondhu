# PartsBondhu — Meku Automotive Intelligence & Voice Pipeline Documentation

## 1. Architecture Overview

Meku (`মেকু`) is PartsBondhu's multilingual automotive troubleshooting, spare-parts compatibility, and service-network assistant supporting **Standard Bangla**, **Banglish**, **English**, and mixed Bangla-English terminology.

```text
User (Text or Voice Mic)
  ├── Browser Web Speech API (SpeechRecognition: bn-BD / en-US, sequential turn-based)
  │     └── AiVoiceRecorder.jsx (no stale transcript closure, honest error handling, auto-send or edit)
  ├── POST /api/v1/ai/chat (optionalAuth)
  │     ├── Authenticated default saved vehicle lookup (customer_vehicles)
  │     ├── Multi-turn follow-up narrowing (activeTopicId -> buildDiagnosticFollowUp)
  │     ├── Structured Automotive Knowledge Base (38 topics, 7 categories, 8 sections each)
  │     ├── Live MySQL parts, compatibility, rare requests, garages & mechanics grounding
  │     ├── Authorized repair job card / estimate / invoice / warranty summary (logged-in owner only)
  │     └── Concise spoken summary fields (spokenTextBn / spokenTextEn)
  └── POST /api/v1/ai/tts (msedge-tts neural male synthesis)
        ├── Bangla: bn-BD-PradeepNeural (Bangladeshi Male, Dhaka accent)
        └── English: en-IN-PrabhatNeural (South Asian Male)
```

---

## 2. Structured Automotive Knowledge Base

File: [automotiveKnowledgeBase.js](file:///c:/Users/Niloy/Downloads/PartsBondhu/backend/src/data/automotiveKnowledgeBase.js)

Contains **38 topics** across **7 categories**:
1. **Engine Problems** — not starting, hard starting, overheating, misfiring, unusual engine noise, excessive exhaust smoke, poor acceleration, high fuel consumption
2. **Battery & Electrical Problems** — dead battery, battery not charging, weak headlights, starter motor problems, blown fuses, dashboard warning lights
3. **Brake Problems** — squeaking/grinding brakes, soft/spongy brake pedal, longer stopping distance, brake vibration, brake fluid leakage
4. **Transmission & Clutch** — clutch slipping, difficulty changing gears, gearbox noise, automatic/CVT transmission jerking
5. **Tyres & Suspension** — uneven tyre wear, steering vibration, vehicle pulling to one side, suspension noise, low tyre pressure, wheel alignment problems
6. **Cooling & Air Conditioning** — radiator overheating, coolant leakage, AC not cooling, cooling fan problems
7. **Motorcycle Problems** — motorcycle not starting, chain noise/slack, spark plug problems, fuel delivery issues, motorcycle overheating

### 8-Point Safety-First Response Structure
Every troubleshooting reply provides:
1. What the symptom might mean (never claims a definite diagnosis).
2. Common possible causes.
3. Follow-up questions to narrow down the fault.
4. Safe initial checks the owner can perform.
5. Recommended solutions.
6. Whether a trained mechanic is required (or urgent stop).
7. Spare parts that might be needed.
8. Explicit safety warnings (e.g., never open a hot radiator cap, never drive with leaking brake fluid, never clean a motorcycle chain while the engine is running).

---

## 3. Multi-Turn Context & Follow-Up Reasoning

`inquiryState` tracks `machineType`, `brand`, `model`, `year`, `partName`, `partNumber`, `condition`, `budget`, `location`, `activeTopicId`, `symptomSeverity`, and `lastIntent`.

- Follow-up answers are evaluated against `activeTopicId` **before** fresh keyword matching so replies like *"Dashboard light on ache ar click sound hocche"* narrow down the starter/battery diagnosis instead of triggering an unrelated dashboard-warning-light reply.
- Part shopping prompts without vehicle details (e.g., `"Amar car er jonno brake pad lagbe."`) explicitly ask for **make, model, and year** before suggesting compatible listings.
- Authenticated users automatically benefit from their default saved vehicle in `customer_vehicles` (never exposing private vehicle/repair records to other users or guests).

---

## 4. Voice Conversation Pipeline & Honest Limitations

### Fixed Voice Bugs
1. **Stale transcript closure in `AiVoiceRecorder.jsx`:** Replaced React state check inside timeout with `transcriptRef.current`, preventing live user speech from being prematurely killed and overwritten with a fake sample.
2. **Silent fake fallback removed:** When mic permission is denied (`not-allowed`), unavailable (`no-speech`, `audio-capture`), unsupported (`language-not-supported`), or offline (`network`), Meku displays a clear Bangla/English error message with **Retry Mic**, **Switch to English ASR**, and an explicit opt-in **Insert Sample Query** button.
3. **Floating drawer upgraded:** `AiAssistantDrawer.jsx` now uses real browser `SpeechRecognition` instead of simulating a 1.7s fake transcript.
4. **Concise spoken replies:** Backend returns `spokenTextBn` / `spokenTextEn` so Meku reads a short, natural spoken summary instead of a long markdown checklist.
5. **Autoplay block detection:** `speakWithMeku` catches `NotAllowedError` and notifies the user to tap **Replay**.
6. **Interrupt & turn controls:** Pressing Mic or Stop immediately cancels audio playback so users can interrupt and continue speaking across turns.

### Provider Capabilities & Limitations (Honest Status)
- **Voice Output (TTS):** Live **male Bangladeshi Bangla (`bn-BD-PradeepNeural`)** and **male English (`en-IN-PrabhatNeural`)** neural MP3 synthesis via backend `msedge-tts` (`/api/v1/ai/tts`). Tested live and returning valid MP3 buffers.
- **Voice Input (ASR):** Uses the **browser's Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) in **sequential turn-based mode** (`listen → transcribe → reply → speak aloud`). This is **not** full-duplex real-time WebRTC two-way voice. Bangla (`bn-BD`) ASR works best in Chromium/Chrome/Edge with an active internet connection and microphone permission; browsers lacking `bn-BD` ASR show an explicit notice with English ASR / text fallback.
- **Cloud ASR / Vision APIs:** Server-side `/api/v1/ai/speech-to-text` and automated ML photo recognition (`/api/v1/ai/vision-identify`) await external API keys (`GEMINI_API_KEY` or `OPENAI_API_KEY` + `AI_VISION_PROVIDER` in `backend/.env`). No API credentials are hardcoded.
