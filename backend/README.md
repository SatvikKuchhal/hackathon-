# Backend (`backend/`) — Person B

Owner: **Person B** (`feat/backend`)  
See [`../AGENTS.md`](../AGENTS.md) for the locked API contract and schema guarantees.

## Setup
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows
# source .venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
copy .env.example .env      # Add your free Groq or Gemini API key
uvicorn main:app --reload --port 8000
```

## Required Endpoints
- `GET /api/health`
- `POST /api/analyze` (accepts `audio` file or `transcript` text + optional `role_hint`)
- `GET /api/visits`
- `DELETE /api/visits/{id}`
- `GET /api/samples` (3 pre-built fallback cases: `fmcg`, `pharma`, `insurance`)
