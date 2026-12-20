"""Deterministic guardrails for FieldNote AI adapted from PitLane AI (`agent/guards.py`).

Pure functions, zero I/O — easy to unit-test without an API key.
Responsibilities:
1. Lightweight Hinglish/Hindi prompt-injection net.
2. Verbatim quote / claim verification against the raw transcript (`verified_evidence`).
3. Strict schema normalization + ISO date validation + rule-based `confidence_flags`.
4. Safe abstention payload when the LLM is unavailable (never return HTTP 500 on stage).
"""
from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any, Iterable

VALID_ROLES = {"fmcg", "pharma", "insurance", "general"}
VALID_SENTIMENTS = {"positive", "neutral", "negative"}

# Reused from PitLane AI (validated against 100 Hinglish/Hindi threads).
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
_MONEY_MENTION = re.compile(r"\b(payment|paisa|paise|due|pending|rupee|rupaye|rs\.?|upi|cheque|check|bill|invoice|claim|payout)\b", re.I)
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


def normalize_and_guard(
    raw: dict[str, Any],
    transcript: str,
    role_hint: str | None = None,
) -> dict[str, Any]:
    """Enforce AGENTS.md schema guarantees + deterministic confidence flags."""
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

    # Deterministic check: payment/money talked about, but zero digits in transcript.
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

    return {
        "id": raw.get("id") or f"visit_{uuid.uuid4().hex[:8]}",
        "created_at": raw.get("created_at") or now_iso,
        "role": role,
        "transcript": (transcript or "").strip(),
        "language_detected": str(raw.get("language_detected") or "hinglish").strip().lower(),
        "client_name": client_name,
        "visit_type": str(raw.get("visit_type") or "Field Visit").strip(),
        "summary": str(raw.get("summary") or "Field visit logged from voice note.").strip(),
        "promises": [str(p).strip() for p in (raw.get("promises") or []) if str(p).strip()],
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
    """Graceful abstention payload (PitLane AI pattern): never crash the live demo."""
    return normalize_and_guard(
        {
            "role": role_hint or "general",
            "visit_type": "Field Visit (Manual Review)",
            "summary": "Voice note captured and saved. Structured extraction could not complete automatically.",
            "promises": [],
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
    )
