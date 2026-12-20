from __future__ import annotations

import base64
import json
import os
import re
import uuid
from datetime import datetime, timedelta
from typing import Any

import httpx

from schemas import VisitReport

SYSTEM_PROMPT = """You are FieldNote AI, an assistant for Indian field sales reps, pharma reps, and insurance surveyors.
You receive a messy mixed Hindi + English (Hinglish) field-visit voice note transcript.
Extract a strictly grounded JSON object matching this exact schema (no markdown, no explanation):
{
  "role": "fmcg" | "pharma" | "insurance" | "general",
  "language_detected": "hinglish" | "hindi" | "english",
  "client_name": string | null,
  "visit_type": string,
  "summary": string,
  "promises": string[],
  "order_items": [{"item": string, "qty": string}],
  "risks_or_objections": string[],
  "next_action": string | null,
  "due_date": "YYYY-MM-DD" | null,
  "sentiment": "positive" | "neutral" | "negative",
  "confidence_flags": string[],
  "follow_up_message_hi_en": string,
  "follow_up_message_en": string
}

Rules:
- NEVER hallucinate amounts, dates, or policy numbers. Use null and add a short warning to confidence_flags if missing/unclear.
- Keep summary concise (1-2 clear sentences suitable for a manager).
- Make follow_up_message_hi_en polite, warm, natural WhatsApp Hinglish.
- Make follow_up_message_en clear, concise professional English.
- Today's date is {today}. Resolve relative dates like "next Friday" or "kal" carefully only when unambiguous.
"""


def get_active_provider() -> str:
    preferred = os.getenv("AI_PROVIDER", "groq").strip().lower()
    if preferred == "gemini" and _valid_key(os.getenv("GEMINI_API_KEY")):
        return "gemini"
    if _valid_key(os.getenv("GROQ_API_KEY")):
        return "groq"
    if _valid_key(os.getenv("GEMINI_API_KEY")):
        return "gemini"
    return "local-fallback"


def _valid_key(key: str | None) -> bool:
    if not key:
        return False
    return not key.startswith("your_") and len(key.strip()) > 10


def _build_visit(data: dict[str, Any], transcript: str, role_hint: str | None = None) -> dict[str, Any]:
    now = datetime.now().replace(microsecond=0).isoformat()
    sentiment = str(data.get("sentiment", "neutral")).lower()
    if sentiment not in {"positive", "neutral", "negative"}:
        sentiment = "neutral"

    role = str(data.get("role") or role_hint or "general").lower()
    if role not in {"fmcg", "pharma", "insurance", "general"}:
        role = "general"

    report = VisitReport(
        id=f"visit_{uuid.uuid4().hex[:8]}",
        created_at=now,
        role=role,  # type: ignore[arg-type]
        transcript=transcript.strip(),
        language_detected=str(data.get("language_detected") or "hinglish"),
        client_name=data.get("client_name") or None,
        visit_type=str(data.get("visit_type") or "Field Visit"),
        summary=str(data.get("summary") or "Field visit logged from voice note."),
        promises=list(data.get("promises") or []),
        order_items=list(data.get("order_items") or []),
        risks_or_objections=list(data.get("risks_or_objections") or []),
        next_action=data.get("next_action") or None,
        due_date=data.get("due_date") or None,
        sentiment=sentiment,  # type: ignore[arg-type]
        confidence_flags=list(data.get("confidence_flags") or []),
        follow_up_message_hi_en=str(data.get("follow_up_message_hi_en") or ""),
        follow_up_message_en=str(data.get("follow_up_message_en") or ""),
    )
    return report.model_dump()


def _parse_json_loose(raw: str) -> dict[str, Any]:
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    return json.loads(raw)


def _infer_due_date(text: str) -> str | None:
    lower = text.lower()
    today = datetime.now().date()
    if re.search(r"\b(kal|tomorrow)\b", lower):
        return (today + timedelta(days=1)).isoformat()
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
    return None


def _local_fallback_extract(transcript: str, role_hint: str | None = None) -> dict[str, Any]:
    """Deterministic zero-key Hinglish extractor used when no API key is configured."""
    text = transcript.strip()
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
    if not client_name:
        flags.append("Client name not clearly detected")
    if "payment" in lower and not re.search(r"(?:₹|rs\.?|inr|\brupaye\b|\brupees\b|\d{3,})", lower):
        flags.append("Payment amount not mentioned")
    if not due_date and any(k in lower for k in ["payment", "follow", "pending", "next", "baad"]):
        flags.append("Exact due date not specified")
    flags.append("Generated via local fallback (add GROQ_API_KEY or GEMINI_API_KEY for LLM accuracy)")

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

    return _build_visit(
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


async def _groq_transcribe(audio_bytes: bytes, filename: str, api_key: str) -> str:
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {api_key}"},
            files={"file": (filename or "recording.webm", audio_bytes)},
            data={"model": "whisper-large-v3-turbo", "response_format": "json"},
        )
        resp.raise_for_status()
        return str(resp.json().get("text", "")).strip()


async def _groq_extract(transcript: str, role_hint: str | None, api_key: str) -> dict[str, Any]:
    today = datetime.now().date().isoformat()
    user_msg = f"Role hint: {role_hint or 'auto'}\nTranscript:\n{transcript}"
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": "llama-3.3-70b-versatile",
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT.format(today=today)},
                    {"role": "user", "content": user_msg},
                ],
            },
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        return _parse_json_loose(content)


async def _gemini_analyze(
    api_key: str,
    transcript: str | None = None,
    audio_bytes: bytes | None = None,
    mime_type: str = "audio/webm",
    role_hint: str | None = None,
) -> tuple[str, dict[str, Any]]:
    today = datetime.now().date().isoformat()
    parts: list[dict[str, Any]] = [
        {"text": SYSTEM_PROMPT.format(today=today) + f"\nAlso include a top-level field \"transcript\" with the exact Hinglish transcript.\nRole hint: {role_hint or 'auto'}"}
    ]
    if audio_bytes:
        parts.append(
            {
                "inline_data": {
                    "mime_type": mime_type or "audio/webm",
                    "data": base64.b64encode(audio_bytes).decode("ascii"),
                }
            }
        )
    elif transcript:
        parts.append({"text": f"Transcript:\n{transcript}"})

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            url,
            json={
                "contents": [{"parts": parts}],
                "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
            },
        )
        resp.raise_for_status()
        raw = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        parsed = _parse_json_loose(raw)
        final_transcript = str(parsed.get("transcript") or transcript or "").strip()
        return final_transcript, parsed


async def analyze_transcript(transcript: str, role_hint: str | None = None) -> dict[str, Any]:
    provider = get_active_provider()
    if provider == "groq":
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        data = await _groq_extract(transcript, role_hint, api_key)
        return _build_visit(data, transcript=transcript, role_hint=role_hint)
    if provider == "gemini":
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        final_transcript, data = await _gemini_analyze(api_key, transcript=transcript, role_hint=role_hint)
        return _build_visit(data, transcript=final_transcript or transcript, role_hint=role_hint)
    return _local_fallback_extract(transcript, role_hint=role_hint)


async def analyze_audio(
    audio_bytes: bytes,
    filename: str = "recording.webm",
    content_type: str = "audio/webm",
    role_hint: str | None = None,
) -> dict[str, Any]:
    provider = get_active_provider()
    if provider == "groq":
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        transcript = await _groq_transcribe(audio_bytes, filename, api_key)
        data = await _groq_extract(transcript, role_hint, api_key)
        return _build_visit(data, transcript=transcript, role_hint=role_hint)
    if provider == "gemini":
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        transcript, data = await _gemini_analyze(
            api_key, audio_bytes=audio_bytes, mime_type=content_type, role_hint=role_hint
        )
        return _build_visit(data, transcript=transcript, role_hint=role_hint)
    raise ValueError(
        "Audio transcription needs a free GROQ_API_KEY or GEMINI_API_KEY in backend/.env. "
        "Or send 'transcript' text (e.g. from Browser Web Speech API) for zero-key fallback."
    )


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
