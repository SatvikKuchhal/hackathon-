"""Offline unit tests for host-memory grouping, re-visit context, and speaker turns."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from guardrails import normalize_and_guard
from hosts import attach_previous_visit_context, get_host_by_key, group_visits_by_host, make_host_key
from prompts import build_user_prompt


def test_make_host_key_normalizes():
    assert make_host_key("Sharma General Store.") == "sharma-general-store"
    assert make_host_key("  Dr. Mehta's Clinic  ") == "dr-mehta-s-clinic"
    assert make_host_key(None) is None


def test_group_visits_and_sentiment_trend():
    visits = [
        {
            "id": "v2",
            "created_at": "2026-12-20T11:00:00",
            "client_name": "Sharma General Store",
            "role": "fmcg",
            "sentiment": "negative",
            "promises": ["Pay Rs 18,000 by Friday"],
            "host_promises": ["Pay Rs 18,000 by Friday"],
            "visitor_promises": ["Send invoice copy"],
            "risks_or_objections": ["Second payment delay"],
            "confidence_flags": [],
        },
        {
            "id": "v1",
            "created_at": "2026-12-10T10:00:00",
            "client_name": "sharma general store",
            "role": "fmcg",
            "sentiment": "positive",
            "promises": ["Pay Rs 18,000 by Dec 15"],
            "risks_or_objections": ["Competitor offering 5% extra margin"],
            "confidence_flags": ["Exact due date unclear"],
        },
    ]
    hosts = group_visits_by_host(visits)
    assert len(hosts) == 1
    h = hosts[0]
    assert h["host_key"] == "sharma-general-store"
    assert h["visit_count"] == 2
    assert h["sentiment_trend"] == "declining"
    assert h["latest_sentiment"] == "negative"
    assert h["missing_info_count"] == 1
    assert len(h["active_risks"]) == 2

    fetched = get_host_by_key(visits, "sharma-general-store")
    assert fetched is not None and fetched["visit_count"] == 2


def test_attach_previous_visit_context():
    existing = [
        {
            "id": "v1",
            "created_at": "2026-12-12T09:00:00",
            "client_name": "Gupta Traders",
            "summary": "Initial order placed.",
            "promises": ["Clear Rs 10,000 by Dec 18"],
            "risks_or_objections": ["Low shelf space"],
            "sentiment": "positive",
        }
    ]
    new_visit = {"id": "v2", "client_name": "Gupta Traders"}
    enriched = attach_previous_visit_context(new_visit, existing)
    ctx = enriched["previous_visit_context"]
    assert ctx["is_revisit"] is True
    assert ctx["visit_number"] == 2
    assert ctx["previous_promises"] == ["Clear Rs 10,000 by Dec 18"]


def test_speaker_turns_and_commitment_split():
    out = normalize_and_guard(
        {
            "client_name": "Sharma General Store",
            "host_promises": ["Pay Rs 15,000 on Friday"],
            "visitor_promises": ["Send updated scheme PDF"],
            "speaker_turns": [
                {"speaker": "Speaker 0", "text": "Namaste Sharma ji, stock kaisa chal raha hai?"},
                {"speaker": "Speaker 1", "text": "15 carton oil bhej do, 15000 Friday ko UPI kar dunga."},
            ],
        },
        transcript="Namaste Sharma ji... 15 carton oil bhej do, 15000 Friday ko UPI kar dunga.",
        role_hint="fmcg",
        speaker_mode="diarized",
        duration_seconds=142.4,
    )
    assert out["host_key"] == "sharma-general-store"
    assert out["speaker_mode"] == "diarized"
    assert out["duration_seconds"] == 142.4
    assert [t["speaker"] for t in out["speaker_turns"]] == ["Visitor", "Host"]
    assert len(out["promises"]) == 2  # merged automatically when flat promises omitted


def test_prompt_formats_timestamped_segments():
    prompt = build_user_prompt(
        transcript="",
        role_hint="fmcg",
        now_iso="2026-12-20T11:30:00",
        segments=[
            {"start": 0.0, "end": 5.2, "speaker": "Speaker 0", "text": "Namaste Sharma ji"},
            {"start": 5.5, "end": 12.1, "speaker": "Speaker 1", "text": "Haan bhai 15 carton bhej do"},
        ],
        duration_seconds=12.1,
    )
    assert "[00:00-00:05] Speaker 0: Namaste Sharma ji" in prompt
    assert "[00:05-00:12] Speaker 1: Haan bhai 15 carton bhej do" in prompt
    assert "AUDIO_DURATION_SECONDS: 12.1" in prompt
