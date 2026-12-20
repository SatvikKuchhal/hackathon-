# PitLane AI Reference Patterns — Handoff for Backend Agent

> **Status:** Standalone reference folder on branch `arch/pitlane-reference`.
> **Nothing in `backend/` or `frontend/` was modified.** Review this folder and selectively port what helps strengthen `backend/ai_pipeline.py`.

---

## What This Is
These patterns are copied/adapted directly from **PitLane AI** (our previous Hinglish AI agent, measured at **0.958 Field Accuracy**, **1.000 Intent F1**, **0 schema errors**, **1.0 LLM call/thread** on 60 labelled Hinglish threads using only free-tier APIs).

## Files in This Folder
1. **`llm_client.py`** *(copied verbatim from PitLane AI)*
   - Multi-provider free-tier client (`groq`, `gemini`, `openrouter`, `ollama`).
   - Process-wide `_Gate` concurrency & **429 cooldown limiter** (one 429 pauses concurrent requests and honors `Retry-After` / Gemini `retryDelay`).
   - `_extract_json_obj()` safely recovers JSON even if the model wraps it in prose or markdown fences.
   - Hard request deadline (`LLM_TIME_BUDGET_S`) + `LLMUnavailable` exception so a demo request never hangs forever.
   - Passes Gemini API key via `x-goog-api-key` header (not URL query param).
   - **Env note:** Reads `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`. Adapt 3 lines to read `AI_PROVIDER`, `GROQ_API_KEY`, `GEMINI_API_KEY` from `backend/.env.example`.

2. **`prompts.py`** *(adapted for FieldNote AI's exact `AGENTS.md` schema)*
   - `build_calendar_reference(now_iso)` — pre-computes a **14-day calendar lookup table** (`[TODAY / aaj]`, `[TOMORROW / kal]`, `[DAY AFTER TOMORROW / parso]`, weekdays). Much more reliable than just passing `Today's date is {today}`.
   - `<VOICE_TRANSCRIPT>` wrapper + explicit anti-injection & anti-hallucination rules.
   - `ROLE_FOCUS` hints for `fmcg`, `pharma`, `insurance`, and `general`.

3. **`guardrails.py`** *(pure Python, zero I/O — adapted for FieldNote AI)*
   - `normalize_and_guard(raw, transcript, role_hint)` — enforces `AGENTS.md` schema guarantees, validates `due_date` as a real `YYYY-MM-DD` calendar date, clamps `sentiment`/`role`, flags missing `client_name`, and flags payment/bill mentions that contain no digits.
   - `detect_injection(transcript)` — Hinglish/Hindi prompt-injection net validated against 100 threads.
   - `verified_evidence(claimed, transcript)` — ensures any quoted snippet actually exists in the transcript (verbatim or token-overlap fallback).
   - `build_safe_fallback_visit(transcript, role_hint, reason)` — graceful abstention payload so even if both Groq & Gemini rate-limit on stage, `/api/analyze` returns `200 OK` with the raw transcript and a yellow warning pill instead of HTTP 500.

## Key PitLane AI Lessons / Gotchas (Save Yourself Debugging Time)
- **Gemini model name:** New AI Studio keys returned HTTP `404` on `gemini-2.5-flash`; **`gemini-3.5-flash-lite`** worked reliably.
- **Groq 2-stage for audio:** Use `whisper-large-v3-turbo` for STT (with a Hinglish domain vocabulary prompt hint) + `llama-3.3-70b-versatile` for strict JSON extraction so you can debug STT typos separately from LLM extraction.
- **Single-shot LLM call:** Do NOT burn extra LLM turns for validation/formatting — run deterministic Python checks in `guardrails.py` instead.

## Suggested Minimal Integration (Optional, Pick What You Want)
When reviewing `backend/ai_pipeline.py` (already runnable on `main`):
1. Replace `_parse_json_loose` with `_extract_json_obj` from `llm_client.py` (handles extra prose around JSON).
2. Add `build_calendar_reference()` from `prompts.py` into the user prompt so `"parso"` / `"next Friday"` resolve accurately.
3. Run `normalize_and_guard()` from `guardrails.py` right before returning the visit JSON (catches invalid `due_date`, missing payment amount, missing client name, and injection text).
4. Optionally adopt `_Gate` + `Retry-After` handling from `llm_client.py` for rock-solid free-tier 429 recovery.
