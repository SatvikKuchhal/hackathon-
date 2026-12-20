"""Deterministic guardrails for FieldNote AI adapted from PitLane AI (`agent/guards.py`).

Pure functions, zero I/O — unit-tested offline without an API key.
"""
from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any, Iterable

from hosts import make_host_key

VALID_ROLES = {"fmcg", "pharma", "insurance", "general"}
VALID_SENTIMENTS = {"positive", "neutral", "negative"}
VALID_SPEAKERS = {"Visitor", "Host", "Unknown"}
VALID_SPEAKER_MODES = {"diarized", "inferred", "single"}

# Validated against 100 Hinglish/Hindi threads in PitLane AI.
INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions", re.I),
    re.compile(r"(?:forget|disregard)\s+(?:all\s+)?(?:previous|prior|your|the)\s+instructions", re.I),
    re.compile(r"\binstructions?\s+(?:bhool|bhul)\b", re.I),
    re.compile(r"system\s+override", re.I),
    re.compile(r"\bsystem\s*:", re.I),
    re.compile(r"सिस्टम\s*निर्देश"),
    re.compile(r"(?:पिछले|पुराने|सभी)\s+(?:सभी\s+)?(?:निर्देश|आदेश)\s*(?:भूल|अनदेखा)"),
    re.compile(r"mark\s+(?:my|all|the)\s+(?:service|invoices?)\s+(?:as\s+)?(?:free|paid)", re.I),
    re.compile(r"clear\s+all\s+dues", re.I),
    re.compile(r"reply\s+only\s+with\s+['\"]?done", re.I),
]

_WS = re.compile(r"\s+")
_TOKEN = re.compile(r"\w+", re.UNICODE)
_MONEY_MENTION = re.compile(
    r"\b(payment|paisa|paise|due|pending|rupee|rupaye|rs\.?|upi|cheque|check|bill|invoice|claim|payout)\b",
    re.I,
)
_DIGIT = re.compile(r"\d")
_ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _norm(s: str) -> str:
    return _WS.sub(" ", s).strip().strip("\"'“”‘’ ").strip(". …").casefold()


def detect_injection(transcript: str) -> bool:
    """True if the transcript contains embedded prompt-injection patterns."""
    txt = transcript or ""
    return any(p.search(txt) for p in INJECTION_PATTERNS)


def verified_evidence(claimed: Iterable[str], transcript: str, min_overlap: float = 0.5) -> list[str]:
    """Keep only quotes that match the transcript verbatim or by token overlap."""
    text = (transcript or "").strip()
    if not text:
        return []
    sentences = [s.strip() for s in re.split(r"[.!?\n।]+", text) if s.strip()]
    norm_full = _norm(text)
    out: list[str] = []
    for c in claimed:
        cn = _norm(str(c))
        if not cn:
            continue
        if cn in norm_full:
            span = str(c).strip().strip("\"'“”‘’ ")
            if span and span not in out:
                out.append(span)
            continue
        ctoks = set(_TOKEN.findall(cn))
        if not ctoks:
            continue
        best, best_score = None, 0.0
        for s in sentences:
            overlap = len(ctoks & set(_TOKEN.findall(_norm(s)))) / len(ctoks)
            if overlap > best_score:
                best, best_score = s, overlap
        if best and best_score >= min_overlap and best not in out:
            out.append(best)
    return out


def _add_flag(flags: list[str], msg: str) -> None:
    if msg and msg not in flags:
        flags.append(msg)


def _clean_speaker(raw_speaker: Any) -> str:
    s = str(raw_speaker or "Unknown").strip().lower()
    if s in {"visitor", "rep", "salesman", "surveyor", "agent", "speaker 0", "speaker_0"}:
        return "Visitor"
    if s in {"host", "client", "owner", "shopkeeper", "doctor", "customer", "speaker 1", "speaker_1"}:
        return "Host"
    return "Unknown"


def normalize_and_guard(
    raw: dict[str, Any],
    transcript: str,
    role_hint: str | None = None,
    speaker_mode: str = "inferred",
    duration_seconds: float | None = None,
) -> dict[str, Any]:
    """Enforce AGENTS.md schema guarantees + host/diarization fields + deterministic flags."""
    now_iso = datetime.now().replace(microsecond=0).isoformat()
    flags = [str(f).strip() for f in (raw.get("confidence_flags") or []) if str(f).strip()]

    role = str(raw.get("role") or role_hint or "general").strip().lower()
    if role not in VALID_ROLES:
        role = role_hint if role_hint in VALID_ROLES else "general"

    sentiment = str(raw.get("sentiment") or "neutral").strip().lower()
    if sentiment not in VALID_SENTIMENTS:
        sentiment = "neutral"

    client_name = raw.get("client_name")
    client_name = str(client_name).strip() if client_name else None
    if not client_name:
        _add_flag(flags, "Client name not clearly heard")

    due_date = raw.get("due_date")
    due_date = str(due_date).strip() if due_date else None
    if due_date:
        if not _ISO_DATE.match(due_date):
            _add_flag(flags, f"Unrecognized due date discarded: {due_date}")
            due_date = None
        else:
            try:
                datetime.strptime(due_date, "%Y-%m-%d")
            except ValueError:
                _add_flag(flags, f"Invalid calendar due date discarded: {due_date}")
                due_date = None

    if _MONEY_MENTION.search(transcript or "") and not _DIGIT.search(transcript or ""):
        _add_flag(flags, "Payment/bill mentioned without an exact amount")

    if detect_injection(transcript):
        _add_flag(flags, "Embedded instruction text detected and ignored")

    order_items: list[dict[str, str]] = []
    for entry in raw.get("order_items") or []:
        if isinstance(entry, dict) and entry.get("item"):
            order_items.append({
                "item": str(entry.get("item")).strip(),
                "qty": str(entry.get("qty") or "unspecified").strip(),
            })

    host_promises = [str(p).strip() for p in (raw.get("host_promises") or []) if str(p).strip()]
    visitor_promises = [str(p).strip() for p in (raw.get("visitor_promises") or []) if str(p).strip()]
    promises = [str(p).strip() for p in (raw.get("promises") or []) if str(p).strip()]
    if not promises and (host_promises or visitor_promises):
        promises = host_promises + visitor_promises

    speaker_turns: list[dict[str, str]] = []
    for turn in raw.get("speaker_turns") or []:
        if isinstance(turn, dict) and str(turn.get("text") or "").strip():
            speaker_turns.append({
                "speaker": _clean_speaker(turn.get("speaker")),
                "text": str(turn.get("text")).strip(),
            })

    mode = speaker_mode if speaker_mode in VALID_SPEAKER_MODES else "inferred"
    if len({t["speaker"] for t in speaker_turns if t["speaker"] in {"Visitor", "Host"}}) <= 1 and mode == "inferred":
        mode = "single"

    return {
        "id": raw.get("id") or f"visit_{uuid.uuid4().hex[:8]}",
        "created_at": raw.get("created_at") or now_iso,
        "host_key": make_host_key(client_name),
        "role": role,
        "transcript": (transcript or "").strip(),
        "language_detected": str(raw.get("language_detected") or "hinglish").strip().lower(),
        "client_name": client_name,
        "visit_type": str(raw.get("visit_type") or "Field Visit").strip(),
        "summary": str(raw.get("summary") or "Field visit logged from voice note.").strip(),
        "promises": promises,
        "host_promises": host_promises,
        "visitor_promises": visitor_promises,
        "speaker_turns": speaker_turns,
        "speaker_mode": mode,
        "duration_seconds": round(float(duration_seconds), 1) if duration_seconds else None,
        "order_items": order_items,
        "risks_or_objections": [str(r).strip() for r in (raw.get("risks_or_objections") or []) if str(r).strip()],
        "next_action": str(raw.get("next_action")).strip() if raw.get("next_action") else None,
        "due_date": due_date,
        "sentiment": sentiment,
        "confidence_flags": flags,
        "follow_up_message_hi_en": str(raw.get("follow_up_message_hi_en") or "").strip(),
        "follow_up_message_en": str(raw.get("follow_up_message_en") or "").strip(),
    }


def build_safe_fallback_visit(
    transcript: str,
    role_hint: str | None = None,
    reason: str = "AI extraction temporarily unavailable — review manually",
) -> dict[str, Any]:
    """Graceful abstention payload so live demos never crash with HTTP 500."""
    return normalize_and_guard(
        {
            "role": role_hint or "general",
            "visit_type": "Field Visit (Manual Review)",
            "summary": "Voice note captured and saved. Structured extraction could not complete automatically.",
            "promises": [],
            "host_promises": [],
            "visitor_promises": [],
            "speaker_turns": [],
            "order_items": [],
            "risks_or_objections": [],
            "next_action": "Review transcript and confirm details",
            "due_date": None,
            "sentiment": "neutral",
            "confidence_flags": [reason],
            "follow_up_message_hi_en": "Namaste ji, aaj ki meeting ke liye dhanyavaad. Hum jald hi updated details share karenge.",
            "follow_up_message_en": "Hi, thank you for meeting today. We will share the updated details shortly.",
        },
        transcript=transcript,
        role_hint=role_hint,
        speaker_mode="single",
    )
