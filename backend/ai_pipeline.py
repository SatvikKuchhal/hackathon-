"""FieldNote AI pipeline — PitLane AI architecture adapted for voice notes.

Pipeline:
1. Audio -> Hinglish transcript via Groq `whisper-large-v3-turbo` (with domain prompt hint)
   or single-call Gemini (`gemini-3.5-flash-lite`) audio -> JSON.
2. Transcript -> single-shot structured JSON via `LLMClient` (`_Gate` 429 limiter,
   `Retry-After` backoff, hard time budget) + 14-day Hinglish calendar reference.
3. Deterministic `guardrails.normalize_and_guard()` enforces AGENTS.md schema,
   validates ISO dates, flags missing amounts/client names, and detects injections.
4. Automatic provider fallback (primary -> secondary -> deterministic local fallback)
   so live demos never crash with HTTP 500/502.
"""
from __future__ import annotations

import logging
import os
import re
from datetime import datetime, timedelta
from typing import Any

from guardrails import build_safe_fallback_visit, normalize_and_guard
from llm_client import (
    LLMClient,
    LLMUnavailable,
    _valid_key,
    available_providers,
    deepgram_transcribe_diarized,
    groq_transcribe,
)
from prompts import SYSTEM_PROMPT, build_user_prompt

logger = logging.getLogger("fieldnote.ai_pipeline")


def get_active_provider() -> str:
    chain = available_providers()
    return chain[0][0] if chain else "local-fallback"


def _infer_due_date(text: str) -> str | None:
    lower = text.lower()
    today = datetime.now().date()
    weekdays = {
        "monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3,
        "friday": 4, "saturday": 5, "sunday": 6,
    }
    for name, target in weekdays.items():
        if name in lower:
            delta = (target - today.weekday()) % 7
            if delta == 0 or f"next {name}" in lower:
                delta += 7
            return (today + timedelta(days=delta)).isoformat()
    if re.search(r"\b(parso|day after tomorrow)\b", lower):
        return (today + timedelta(days=2)).isoformat()
    if re.search(r"\b(kal|tomorrow)\b", lower):
        return (today + timedelta(days=1)).isoformat()
    if re.search(r"\b(aaj|today)\b", lower):
        return today.isoformat()
    return None


def _local_fallback_extract(
    transcript: str,
    role_hint: str | None = None,
    note: str = "Generated via local fallback (add GROQ_API_KEY or GEMINI_API_KEY for LLM accuracy)",
) -> dict[str, Any]:
    """Deterministic zero-key Hinglish extractor for offline/fallback safety."""
    text = (transcript or "").strip()
    lower = text.lower()

    role = role_hint if role_hint in {"fmcg", "pharma", "insurance", "general"} else "general"
    if role == "general":
        if any(k in lower for k in ["clinic", "doctor", "dr.", "pharma", "sample", "patient", "stockist"]):
            role = "pharma"
        elif any(k in lower for k in ["claim", "survey", "policy", "fir", "rc", "insurance", "bumper", "workshop"]):
            role = "insurance"
        elif any(k in lower for k in ["store", "carton", "order", "payment", "oil", "atta", "invoice", "discount"]):
            role = "fmcg"

    client_name: str | None = None
    m = re.search(
        r"(?:^|\b(?:aaj|met|visited)\s+)([A-Z][A-Za-z0-9.&'\s]{1,36}?(?:Store|Clinic|Motors|Enterprises|Traders|Hospital|Pharmacy|Agency|Mart))",
        text,
        flags=re.IGNORECASE,
    )
    if not m:
        m = re.search(r"\b(Dr\.?\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)", text)
    if not m:
        m = re.search(r"\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:se mila|ji se mila|visit kiya)\b", text)
    if m:
        client_name = re.sub(r"^(?:aaj|met|visited)\s+", "", m.group(1), flags=re.IGNORECASE).strip()

    order_items: list[dict[str, str]] = []
    for qty, unit, item in re.findall(
        r"\b(\d+)\s*(cartons?|packs?|boxes?|units?|pieces?|pcs|bottles?|kg|litres?|ltr)\s+(?:of\s+)?([A-Za-z0-9][A-Za-z0-9\s\-]{1,28}?)(?=\s+(?:ka|ki|ke|aur|and|order|diya|,|\.)|$)",
        text,
        flags=re.IGNORECASE,
    ):
        order_items.append({"item": item.strip().title(), "qty": f"{qty} {unit.lower()}"})

    promises: list[str] = []
    for sent in re.split(r"(?<=[.!?।])\s+", text):
        sl = sent.lower()
        if any(k in sl for k in ["bola", "promise", "payment", "mil jayega", "aa jayega", "bhej denge", "try karenge", "submit"]):
            if len(sent.strip()) > 8:
                promises.append(sent.strip().rstrip("."))

    risks: list[str] = []
    for sent in re.split(r"(?<=[.!?।])\s+", text):
        sl = sent.lower()
        if any(k in sl for k in ["competitor", "discount", "objection", "complain", "problem", "issue", "missing", "pending", "hold", "delay", "nahi"]):
            if "exact amount" not in sl and len(sent.strip()) > 8:
                risks.append(sent.strip().rstrip("."))

    due_date = _infer_due_date(text)

    next_action: str | None = None
    for sent in re.split(r"(?<=[.!?।])\s+", text):
        sl = sent.lower()
        if any(k in sl for k in ["bhej", "confirm", "follow", "remind", "collect", "update dena", "call karna", "share"]):
            next_action = sent.strip().rstrip(".")
            break

    flags: list[str] = []
    if not due_date and any(k in lower for k in ["payment", "follow", "pending", "next", "baad"]):
        flags.append("Exact due date not specified")
    flags.append(note)

    neg_hits = sum(1 for k in ["angry", "cancel", "refund", "complaint", "bad", "dispute", "hold"] if k in lower)
    pos_hits = sum(1 for k in ["order", "positive", "accha", "confirm", "agreed", "happy", "repeat", "done"] if k in lower)
    sentiment = "negative" if neg_hits > pos_hits else ("positive" if pos_hits > 0 else "neutral")

    client_label = client_name or "the client"
    summary_parts = [f"Visited {client_label} ({role.upper()})."]
    if order_items:
        summary_parts.append("Order/items noted: " + ", ".join(f"{o['qty']} {o['item']}" for o in order_items) + ".")
    if promises:
        summary_parts.append(f"{len(promises)} commitment(s) recorded.")
    if risks:
        summary_parts.append(f"{len(risks)} risk/objection(s) flagged for manager review.")

    visit_type = {
        "fmcg": "Order & Payment Follow-up",
        "pharma": "Doctor Detailing Visit",
        "insurance": "Claim Survey & Verification",
        "general": "Field Visit",
    }[role]

    hi_en = (
        f"Namaste {client_name or 'ji'}, aaj milkar accha laga! "
        f"Aapki visit details note kar li gayi hain. "
        f"{'Agla step: ' + next_action + '.' if next_action else 'Jaldi follow-up share karte hain.'} Dhanyavaad!"
    )
    en = (
        f"Hi {client_name or 'there'}, great speaking with you today! "
        f"We have logged our visit notes. "
        f"{'Next step: ' + next_action + '.' if next_action else 'We will follow up shortly.'}"
    )

    return normalize_and_guard(
        {
            "role": role,
            "language_detected": "hinglish",
            "client_name": client_name,
            "visit_type": visit_type,
            "summary": " ".join(summary_parts),
            "promises": promises[:4],
            "order_items": order_items[:6],
            "risks_or_objections": risks[:4],
            "next_action": next_action,
            "due_date": due_date,
            "sentiment": sentiment,
            "confidence_flags": flags,
            "follow_up_message_hi_en": hi_en,
            "follow_up_message_en": en,
        },
        transcript=text,
        role_hint=role_hint,
    )


async def analyze_transcript(transcript: str, role_hint: str | None = None) -> dict[str, Any]:
    """Extract structured VisitReport from transcript with provider fallback + guardrails."""
    clean_text = (transcript or "").strip()
    chain = available_providers()
    if not chain:
        return _local_fallback_extract(clean_text, role_hint=role_hint)

    last_err: Exception | None = None
    for provider, api_key in chain:
        try:
            client = LLMClient(provider=provider, api_key=api_key)
            user_prompt = build_user_prompt(
                transcript=clean_text,
                role_hint=role_hint,
                include_transcript_field=False,
            )
            parsed, _usage = await client.chat_json(
                system_prompt=SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.0,
            )
            return normalize_and_guard(parsed, transcript=clean_text, role_hint=role_hint)
        except (LLMUnavailable, Exception) as exc:
            logger.warning("Provider %s failed during transcript extraction: %s", provider, exc)
            last_err = exc

    note = f"All LLM providers unavailable ({last_err}); used deterministic fallback"
    return _local_fallback_extract(clean_text, role_hint=role_hint, note=note)


async def analyze_audio(
    audio_bytes: bytes,
    filename: str = "recording.webm",
    content_type: str = "audio/webm",
    role_hint: str | None = None,
) -> dict[str, Any]:
    """Transcribe (with optional acoustic diarization) & extract VisitReport.

    Diarization / STT priority:
    1. If `DEEPGRAM_API_KEY` is configured: real acoustic speaker diarization (`diarize=true`).
    2. Else Groq `whisper-large-v3-turbo` (`verbose_json` timestamped segments) + LLM turn attribution.
    3. Else Gemini `gemini-3.5-flash-lite` native audio listening + direct Visitor/Host separation.
    """
    chain = available_providers()
    dg_key = os.getenv("DEEPGRAM_API_KEY", "").strip()
    has_dg = _valid_key(dg_key)

    if not chain and not has_dg:
        raise ValueError(
            "Audio transcription needs a free GROQ_API_KEY or GEMINI_API_KEY in backend/.env. "
            "Or send 'transcript' text (e.g. from Browser Web Speech API) for zero-key fallback."
        )

    last_err: Exception | None = None
    captured_transcript = ""
    captured_segments: list[dict[str, Any]] = []
    captured_duration: float | None = None
    speaker_mode = "inferred"

    if has_dg:
        try:
            dg = await deepgram_transcribe_diarized(audio_bytes, content_type, dg_key)
            captured_transcript = dg["text"]
            captured_segments = dg["segments"]
            captured_duration = dg["duration_seconds"]
            if captured_segments:
                speaker_mode = "diarized"
        except Exception as exc:
            logger.warning("Deepgram diarization failed; falling back to Groq/Gemini: %s", exc)
            last_err = exc

    for provider, api_key in chain:
        try:
            if provider == "groq":
                if not captured_transcript:
                    stt = await groq_transcribe(audio_bytes, filename, api_key)
                    captured_transcript = stt["text"]
                    captured_segments = stt["segments"]
                    captured_duration = stt["duration_seconds"]
                    speaker_mode = "inferred"
                if not captured_transcript:
                    return build_safe_fallback_visit(
                        transcript="",
                        role_hint=role_hint,
                        reason="Audio appeared silent or unintelligible — please re-record",
                    )
                client = LLMClient(provider="groq", api_key=api_key)
                user_prompt = build_user_prompt(
                    transcript=captured_transcript,
                    role_hint=role_hint,
                    include_transcript_field=False,
                    segments=captured_segments,
                    duration_seconds=captured_duration,
                )
                parsed, _usage = await client.chat_json(
                    system_prompt=SYSTEM_PROMPT,
                    user_prompt=user_prompt,
                    temperature=0.0,
                )
                return normalize_and_guard(
                    parsed,
                    transcript=captured_transcript,
                    role_hint=role_hint,
                    speaker_mode=speaker_mode,
                    duration_seconds=captured_duration,
                )

            if provider == "gemini":
                client = LLMClient(provider="gemini", api_key=api_key)
                use_native_audio = not bool(captured_transcript)
                user_prompt = build_user_prompt(
                    transcript=captured_transcript,
                    role_hint=role_hint,
                    include_transcript_field=use_native_audio,
                    segments=captured_segments if not use_native_audio else None,
                    duration_seconds=captured_duration,
                )
                parsed, _usage = await client.chat_json(
                    system_prompt=SYSTEM_PROMPT,
                    user_prompt=user_prompt,
                    temperature=0.0,
                    audio_bytes=audio_bytes if use_native_audio else None,
                    audio_mime_type=content_type or "audio/webm",
                )
                final_transcript = str(parsed.get("transcript") or captured_transcript or "").strip()
                return normalize_and_guard(
                    parsed,
                    transcript=final_transcript,
                    role_hint=role_hint,
                    speaker_mode="diarized" if use_native_audio else speaker_mode,
                    duration_seconds=captured_duration,
                )
        except (LLMUnavailable, Exception) as exc:
            logger.warning("Provider %s failed during audio analysis: %s", provider, exc)
            last_err = exc

    if captured_transcript:
        return _local_fallback_extract(
            captured_transcript,
            role_hint=role_hint,
            note=f"STT succeeded; LLM extraction fell back locally ({last_err})",
        )

    raise RuntimeError(f"All configured AI providers failed for audio analysis: {last_err}")


def build_manager_summary(visits: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(visits)
    if total == 0:
        return {
            "total_visits": 0,
            "open_promises_count": 0,
            "flagged_risks_count": 0,
            "missing_info_count": 0,
            "sentiment_breakdown": {"positive": 0, "neutral": 0, "negative": 0},
            "executive_brief": "No field visits recorded yet. Record a conversation or load a sample to generate the manager briefing.",
            "priority_risks": [],
            "upcoming_actions": [],
            "highlights": [],
        }

    sentiment = {"positive": 0, "neutral": 0, "negative": 0}
    open_promises = 0
    risks: list[str] = []
    actions: list[str] = []
    highlights: list[str] = []
    missing_info = 0

    for v in visits:
        s = v.get("sentiment", "neutral")
        sentiment[s if s in sentiment else "neutral"] += 1
        client = v.get("client_name") or "Unnamed Client"
        open_promises += len(v.get("promises") or [])
        missing_info += len(v.get("confidence_flags") or [])

        for r in v.get("risks_or_objections") or []:
            risks.append(f"{client}: {r}")

        if v.get("next_action"):
            due = f" (Due: {v['due_date']})" if v.get("due_date") else ""
            actions.append(f"{client}: {v['next_action']}{due}")

        highlights.append(f"{client} — {v.get('summary', '')}")

    brief = (
        f"Across {total} recorded field visit(s), reps logged {open_promises} promise(s), "
        f"{len(risks)} risk/objection(s), and {missing_info} missing-info flag(s). "
        f"Overall sentiment: {sentiment['positive']} positive, {sentiment['neutral']} neutral, {sentiment['negative']} negative."
    )
    if risks:
        brief += f" Top priority alert: {risks[0]}."

    return {
        "total_visits": total,
        "open_promises_count": open_promises,
        "flagged_risks_count": len(risks),
        "missing_info_count": missing_info,
        "sentiment_breakdown": sentiment,
        "executive_brief": brief,
        "priority_risks": risks[:6],
        "upcoming_actions": actions[:6],
        "highlights": highlights[:6],
    }
