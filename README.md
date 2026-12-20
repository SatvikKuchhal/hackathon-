# FieldNote AI — Voice-to-Field-Visit Report Assistant

> **AI Hackathon — Problem Statement #3:** *Writing field-visit reports from a voice note* (Theme: Voice AI for field teams)  
> **Deadline:** December 20, 2026 — **4:00 PM IST**  
> **Constraint:** **100% Free / Zero Paid APIs**

---

## Problem
FMCG salesmen, insurance surveyors, and pharma reps visit dozens of shops/sites a day and rarely file structured visit reports. Managers stay blind, and records go stale by evening.

## Solution
Record or upload a short **mixed Hindi + English (Hinglish)** voice note → get:
1. Clean Hinglish transcript
2. Structured visit report (client, summary, promises, order items, objections/risks, next action, due date, sentiment)
3. Smart **confidence flags** (e.g., *"Payment amount not mentioned"*, *"Exact date unclear"*)
4. Auto-updated **mini CRM table** + manager summary stats
5. One-click **WhatsApp follow-up message** in Hinglish or English

> **For AI Agents:** Read [AGENTS.md](./AGENTS.md) first for full shared context, strict folder ownership, Git workflow, and the locked API contract.

---

## Free Tech Stack (₹0 / No Credit Card)
- **Frontend (`frontend/`):** React + Vite + Tailwind CSS + Browser `MediaRecorder` (+ Chrome Web Speech API fallback)
- **Backend (`backend/`):** Python FastAPI + SQLite / `visits.json`
- **AI (Free Tier):**
  - **Option 1 (Fastest):** Groq Free Tier (`whisper-large-v3-turbo` STT + `llama-3.3-70b-versatile` JSON extraction)
  - **Option 2 (Single-call):** Google AI Studio Free Tier (Gemini Flash audio → JSON)
- **Demo Backup:** 3 pre-recorded Hinglish sample audios + cached fallback JSONs

---

## Repo Structure (Zero Merge Conflicts)
```text
hackathon-/
├── AGENTS.md                  # Shared context for both contributors & AI agents
├── README.md                  # Project overview & quick start
├── .gitignore                 # Ignores .env, node_modules, venv, temp uploads
├── frontend/                  # Person A ONLY (React + Vite + Tailwind)
└── backend/                   # Person B ONLY (FastAPI + Free AI Pipeline)
    └── .env.example           # Copy to .env and fill free API key
```

---

## Contributors & Split
| Contributor | Branch | Owns | Focus |
| :--- | :--- | :--- | :--- |
| **Person A** | `feat/frontend` | `frontend/` | Voice recorder, upload, sample buttons, structured report card, mini CRM table, WhatsApp follow-up draft |
| **Person B** | `feat/backend` | `backend/` | Free-tier Hinglish STT + JSON extraction, `POST /api/analyze`, `visits.json`/SQLite storage, 3 sample backups, evaluation |

---

## Data & Model Strategy (Do NOT Train From Scratch)
Pre-trained models already understand Hinglish out of the box. Today's focus is the **pipeline, extraction schema, validation flags, and UX**.

- **Today's Test Set:** Record 5–8 realistic 20–40 sec Hinglish voice notes (FMCG shop, pharma doctor, insurance surveyor, noisy clip, missing-amount clip).
- **Public Hinglish Datasets (v2 fine-tuning roadmap):**
  - [`agarwalayushi/hinglish`](https://huggingface.co/datasets/agarwalayushi/hinglish) ([GitHub](https://github.com/ayushi-agarwall/hinglish-audio-dataset))
  - [`ai4bharat/IndicVoices`](https://huggingface.co/datasets/ai4bharat/IndicVoices) ([AI4Bharat GitHub](https://github.com/AI4Bharat))
- **Similar Open-Source Projects (Architecture inspiration):**
  - [`nikoloside/voice-notes`](https://github.com/nikoloside/voice-notes)
  - [`OpenWhispr/openwhispr`](https://github.com/OpenWhispr/openwhispr)

---

## Timeline (Today, Till 4:00 PM IST)
- **10:45 AM:** Push repo context & scaffold (`frontend/` + `backend/`). Both create branches.
- **12:00 PM:** Checkpoint 1 — Backend handles 1 real Hinglish clip; Frontend works end-to-end on mock JSON.
- **1:30 PM:** Checkpoint 2 — Connect Frontend to live Backend (`POST /api/analyze` + `GET /api/visits`).
- **2:30 PM:** **Feature Freeze** — 3 sample audio backups + cached JSON fallbacks ready.
- **3:15 PM:** Final merge to `main`, README polish, bug fixes only.
- **3:30 – 4:00 PM:** Rehearse 2-min live pitch, record 60-sec backup video, submit.

## 2-Minute Demo Script
1. **Hook (15s):** Field reps visit 20 shops/day, file almost nothing, managers stay blind.
2. **Live Record (45s):** Speak messy Hinglish live for ~20s (client, order, payment promise, objection) → click Generate.
3. **Result (40s):** Show transcript, extracted JSON card, missing-info warning flag, auto-updated CRM table, and 1-click WhatsApp follow-up.
4. **Reliability Flex (20s):** Click a pre-loaded sample (e.g., *Insurance Surveyor*) to show multi-industry support + ₹0 free-tier architecture.
