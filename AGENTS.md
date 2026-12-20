# AGENTS.md — Shared Hackathon Context

> Read this file completely before writing code. Two contributors (each with an AI coding agent) are building this repo in parallel against a hard deadline of **4:00 PM IST today (2026-12-20)**.

---

## 1. Mission & Constraints
- **Problem Statement (#3):** *Writing field-visit reports from a voice note* (Theme: Voice AI for field teams).
  - Target users: FMCG salesmen, insurance surveyors, pharma representatives.
  - Core flow: Mixed **Hindi + English (Hinglish)** voice note → transcript → structured visit report (what was discussed, promised, next steps, risks) → auto-updated CRM record → follow-up message draft.
- **Budget Constraint:** **NO paid APIs.** Use only:
  - **Groq Free Tier** (`whisper-large-v3-turbo` for STT + `llama-3.3-70b-versatile` for JSON extraction), **OR**
  - **Google AI Studio Free Tier** (Gemini Flash multimodal audio → JSON), **OR**
  - **Browser Web Speech API** (`hi-IN` / `en-IN`) as a zero-key fallback for live mic input.
- **No Model Training:** Do NOT try to train or fine-tune a model today. Pre-trained models handle Hinglish already. Spend time on prompt reliability, validation flags, storage, UX, and demo backups.
- **Deadline:** **4:00 PM IST (Feature Freeze at 2:30 PM).** Prefer simple, working, polished code over over-engineering.

---

## 2. Strict Folder Ownership (Avoid Merge Conflicts)
- **Person A (Branch: `feat/frontend`)** edits **ONLY** `frontend/`.
  - Never modify files inside `backend/`.
  - Build against the locked API contract below using mock data first so you are never blocked.
- **Person B (Branch: `feat/backend`)** edits **ONLY** `backend/`.
  - Never modify files inside `frontend/`.
  - Enable permissive CORS (`allow_origins=["*"]`) so the Vite dev server (`http://localhost:5173`) can call FastAPI (`http://localhost:8000`) immediately.
- **Shared files (`README.md`, `AGENTS.md`, `.gitignore`):** Only change after quick confirmation with the other contributor.
- **Secrets:** Never commit `.env` or API keys. Only commit `backend/.env.example`.

---

## 3. Git Workflow
```bash
git clone https://github.com/SatvikKuchhal/hackathon-.git
cd hackathon-

# Person A:
git checkout -b feat/frontend

# Person B:
git checkout -b feat/backend
```
Sync via Pull Requests into `main` at checkpoints (**12:00 PM**, **1:30 PM**, **3:15 PM**).

---

## 4. Locked API Contract (Source of Truth)

Base URL (local dev): `http://localhost:8000` (configure via `VITE_API_BASE_URL` in frontend).

### `GET /api/health`
Returns `{ "status": "ok", "provider": "groq" | "gemini" }`.

### `POST /api/analyze`
Accepts `multipart/form-data` with **either**:
- `audio`: uploaded audio file (`.webm`, `.wav`, `.mp3`, `.m4a`, `.ogg`), **OR**
- `transcript`: plain text string (used when Web Speech API fallback is active).
- Optional field: `role_hint` (`"fmcg" | "pharma" | "insurance" | "general"`).

**Response (`200 OK` JSON):**
```json
{
  "id": "visit_001",
  "created_at": "2026-12-20T11:30:00",
  "role": "fmcg",
  "transcript": "Sharma General Store se mila. Unhone bola payment next Friday tak aa jayega...",
  "language_detected": "hinglish",
  "client_name": "Sharma General Store",
  "visit_type": "Payment Follow-up & Order",
  "summary": "Discussed pending payment and took a repeat order of 20 cartons.",
  "promises": ["Pay pending invoice by next Friday"],
  "order_items": [{ "item": "Cooking Oil", "qty": "20 cartons" }],
  "risks_or_objections": ["Competitor offering 5% higher discount"],
  "next_action": "Send invoice copy and confirm delivery slot",
  "due_date": "2026-12-27",
  "sentiment": "positive",
  "confidence_flags": ["Payment amount not mentioned"],
  "follow_up_message_hi_en": "Namaste Sharma ji, aaj milkar accha laga! Aapka 20 carton cooking oil order note kar liya hai. Pending payment next Friday tak confirm kar dijiyega. Dhanyavaad!",
  "follow_up_message_en": "Hi Sharma ji, great meeting you today! We've noted your order for 20 cartons of cooking oil. Looking forward to the pending payment by next Friday."
}
```

**Schema Guarantees:**
- Every array field (`promises`, `order_items`, `risks_or_objections`, `confidence_flags`) defaults to `[]` if missing.
- Unknown scalar strings (`client_name`, `due_date`) return `null` (never hallucinate amounts or dates; add a note to `confidence_flags` instead).
- `sentiment` is strictly one of: `"positive" | "neutral" | "negative"`.
- Successfully analyzed visits are auto-saved to storage (`backend/visits.json` or SQLite).

### `GET /api/visits`
Returns `{ "visits": [ /* array of Visit objects, newest first */ ] }`.

### `DELETE /api/visits/{id}`
Deletes a visit by `id` (handy for resetting before demo). Returns `{ "deleted": true, "id": "..." }`.

### `GET /api/samples`
Returns 3 pre-built realistic Hinglish demo cases (`fmcg`, `pharma`, `insurance`) in the exact same Visit JSON schema so the frontend can demo instantly even if mic or Wi-Fi/rate-limit fails.

---

## 5. Planned Component Checklist

### Frontend (`frontend/`) — Person A
- [ ] React + Vite + Tailwind setup with `.env` support (`VITE_API_BASE_URL=http://localhost:8000`)
- [ ] `src/data/mockResponse.js` mirroring the exact API contract above
- [ ] `VoiceRecorder`: live mic recording (`MediaRecorder`), file upload (`.mp3`/`.wav`/`.webm`), Web Speech API (`hi-IN`) fallback toggle, and 3 one-click Sample Demo buttons
- [ ] `ReportCard`: clean display of transcript, summary, promises, order items, objections/risks, next action, due date, sentiment badge, and yellow warning pills for `confidence_flags`
- [ ] `FollowUpCard`: Hinglish / English toggle + Copy button + `https://wa.me/?text=...` WhatsApp button
- [ ] `VisitTable`: mini CRM log fetched from `GET /api/visits` + simple manager summary stats (Total Visits, Open Promises, Flagged Risks)

### Backend (`backend/`) — Person B
- [ ] FastAPI app (`main.py`) with CORS enabled and `requirements.txt`
- [ ] `ai_pipeline.py`: free-tier Hinglish STT + strict JSON extraction (`GROQ_API_KEY` or `GEMINI_API_KEY` from `.env`)
- [ ] Text-only fallback support when `transcript` is sent instead of `audio`
- [ ] `storage.py`: persistent `visits.json` (or SQLite) for save/list/delete
- [ ] `sample_data/`: 3 realistic cached Hinglish sample responses (`fmcg`, `pharma`, `insurance`) served by `GET /api/samples`
- [ ] Clean error handling when API key is missing or rate-limited (never crash; return actionable message)

---

## 6. Reference Links (Inspiration & Future Training Data)
- Hinglish Speech Dataset: `agarwalayushi/hinglish` (Hugging Face) / `ayushi-agarwall/hinglish-audio-dataset` (GitHub)
- Spontaneous Indian Speech: `ai4bharat/IndicVoices` (Hugging Face) / `github.com/AI4Bharat`
- Similar Open-Source Pipelines: `nikoloside/voice-notes`, `OpenWhispr/openwhispr`
