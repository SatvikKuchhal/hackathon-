# FieldNote AI — Live API Contract (Auth + D1 Persistence)

> **Live Single URL (Frontend + API):** `https://fieldnote-ai-backend.yashawachar101.workers.dev`  
> Use relative paths (`/api/...`) in `frontend/` so dev (Vite proxy) and production (Cloudflare Workers) both work with zero CORS issues.  
> **All mock data has been wiped.** Every user and visit lives permanently in **Cloudflare D1**.

---

## 1. Auth Flow (Required for All Data Routes)

Store the returned `token` in `localStorage` and send it on every protected request:
```http
Authorization: Bearer <token>
```

### `POST /api/auth/register` *(Public)*
Request JSON:
```json
{ "name": "Rahul Verma", "email": "rahul@example.com", "password": "secretpassword", "role": "visitor" }
```
`role` is `"visitor"` or `"manager"`.  
Response (`201 Created`):
```json
{ "token": "<jwt>", "user": { "id": "usr_...", "name": "Rahul Verma", "email": "rahul@example.com", "role": "visitor", "created_at": "..." } }
```

### `POST /api/auth/login` *(Public)*
Request JSON: `{ "email": "...", "password": "..." }`  
Response (`200 OK`): `{ "token": "<jwt>", "user": { ... } }`

### `GET /api/auth/me` *(Auth required)*
Response (`200 OK`): `{ "user": { "id", "name", "email", "role", "created_at" } }`  
Use on app load to route automatically:
- `user.role === "visitor"` → **Visitor Platform**
- `user.role === "manager"` → **Manager Platform**
- No token / `401` → **Landing Page** (with Login / Register modal or page)

---

## 2. Core Data Endpoints (All Auth Required)

### `GET /api/health` *(Public)*
Returns `{ "status": "ok", "runtime": "cloudflare-worker", "storage": "d1", "auth": true, "provider": "gemini" | "groq" }`.

### `POST /api/analyze` *(Visitor or Manager)*
`multipart/form-data`:
- `audio`: file (`.webm`, `.mp3`, `.wav`, `.m4a`, `.ogg` — 15s to 8+ min), **OR**
- `transcript`: string
- `role_hint` *(optional)*: `"fmcg" | "pharma" | "insurance" | "general"`

Returns the saved **Visit** JSON (automatically stamped with `visitor_id`, `visitor_name`, `host_key`, and real `previous_visit_context` from D1):
```json
{
  "id": "visit_...",
  "visitor_id": "usr_...",
  "visitor_name": "Rahul Verma",
  "created_at": "2026-12-20T06:30:00",
  "host_key": "sharma-general-store",
  "role": "fmcg",
  "client_name": "Sharma General Store",
  "visit_type": "Payment Follow-up",
  "summary": "...",
  "transcript": "...",
  "language_detected": "hinglish",
  "promises": ["..."],
  "host_promises": ["..."],
  "visitor_promises": ["..."],
  "speaker_turns": [{ "speaker": "Visitor" | "Host" | "Unknown", "text": "..." }],
  "speaker_mode": "diarized" | "inferred" | "single",
  "duration_seconds": 142.5,
  "order_items": [{ "item": "Oil", "qty": "15 cartons" }],
  "risks_or_objections": ["..."],
  "next_action": "...",
  "due_date": "2026-12-25",
  "sentiment": "positive" | "neutral" | "negative",
  "confidence_flags": ["..."],
  "follow_up_message_hi_en": "...",
  "follow_up_message_en": "...",
  "previous_visit_context": {
    "is_revisit": true,
    "visit_number": 2,
    "last_visited": "...",
    "last_summary": "...",
    "previous_promises": ["..."],
    "previous_risks": ["..."],
    "previous_sentiment": "neutral"
  }
}
```

### `GET /api/visits` *(Role-scoped)*
- **Visitor:** returns `{ "visits": [...] }` containing **only their own visits**.
- **Manager:** returns `{ "visits": [...] }` containing **all visits** across the team (supports optional `?visitor_id=<usr_id>`).

### `DELETE /api/visits/{id}` *(Role-scoped)*
Visitor can delete only their own visit; Manager can delete any visit. Returns `{ "deleted": true, "id": "..." }`.

### `GET /api/hosts` *(Role-scoped — Visitor "My Visited Hosts" & Manager Host Directory)*
Returns `{ "hosts": [ ... ] }` sorted by `last_visited` desc:
```json
{
  "host_key": "sharma-general-store",
  "host_name": "Sharma General Store",
  "role": "fmcg",
  "visit_count": 2,
  "visitors": ["Rahul Verma"],
  "first_visited": "...",
  "last_visited": "...",
  "latest_sentiment": "neutral",
  "sentiment_trend": "improving" | "stable" | "declining",
  "open_promises": ["..."],
  "host_promises": ["..."],
  "visitor_promises": ["..."],
  "active_risks": ["..."],
  "next_action": "...",
  "due_date": "2026-12-25",
  "missing_info_count": 1,
  "visits": [ /* newest-first full Visit objects */ ]
}
```

### `GET /api/hosts/{host_key}` *(Role-scoped)*
Returns one host object with full `visits[]` timeline (for the **Re-visit Brief** & **Host Timeline Drawer**).

### `GET /api/visitors` *(Manager ONLY — returns `403` for visitors)*
Returns `{ "visitors": [{ "id", "name", "email", "created_at", "visit_count", "last_visit_at" }] }`.

### `GET /api/manager-summary` *(Role-scoped)*
Returns real aggregated KPIs (`total_visits`, `total_hosts`, `active_visitors_count`, `open_promises_count`, `flagged_risks_count`, `missing_info_count`, `sentiment_breakdown`, `executive_brief`, `priority_risks`, `upcoming_actions`, `highlights`).

### `GET /api/samples` *(Public, returns empty array)*
Returns `{ "samples": [] }` — mock data wiped.

---

## 4. Business → Contacts (1..N) → Visits Smart Matching (v2)
- **`POST /api/analyze?preview=true`** — Extracts visit + runs 3-step smart match (**Phone → Business+Location → Contact inside Business**) WITHOUT committing yet. Returns `{ "preview": true, "visit": {...}, "entity_match": { "business_matches": [...], "recommended_business_id", "contact_matches": [...], "recommended_contact_id", "phone_conflict": {...} | null } }`.
- **`POST /api/visits/confirm`** — Commits `{ "visit": {...}, "entity": { "business_id", "business_name", "location", "contact_id", "contact_name", "contact_role", "phone" } }` atomically to D1 (`businesses`, `contacts`, `visits`). Appends new phone numbers without overwriting existing ones.
- **`POST /api/match-entity`** — Live re-match as the agent types a phone number or edits a business/contact name.
- **`GET /api/businesses`** & **`GET /api/businesses/{id}`** — Role-scoped businesses with nested `contacts[]` (each supporting multiple `phones[]`), `contact_count`, `visit_count`, `sentiment_trend`, `active_risks`, and full `visits[]`.

---

## 3. Recommended UI Routing (for Frontend Agent)
- **Logged out:** **Landing Page** (`/`) + Sign In / Create Account (choose `Visitor` or `Manager` role)
- **Visitor Platform:** Record/Upload Conversation (15s–8m) · My Visited Hosts · Re-visit Host Brief (`GET /api/hosts/{host_key}`) · Visit Report (`speaker_turns`, `host_promises`, `visitor_promises`, WhatsApp follow-up)
- **Manager Platform:** KPI Strip (`GET /api/manager-summary`) · Attention Queue (risks + missing info) · Visitors List (`GET /api/visitors`) · Host Timeline Drawer (`GET /api/hosts/{host_key}`)
