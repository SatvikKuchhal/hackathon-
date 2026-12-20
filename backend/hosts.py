"""Host-centric memory & timeline grouping for FieldNote AI.

Pure functions, zero I/O — works directly on the list of visits stored in visits.json.
Enables:
- Visitor side: "My Visited Hosts" + "Re-visit Host Brief" (what was promised last time).
- Manager side: Host timeline, sentiment progression, and slipping-promise visibility.
"""
from __future__ import annotations

import re
from typing import Any

_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_SENTIMENT_SCORE = {"negative": -1, "neutral": 0, "positive": 1}


def make_host_key(client_name: str | None) -> str | None:
    """Normalize a client/host name into a stable lookup key."""
    if not client_name:
        return None
    cleaned = _NON_ALNUM.sub("-", client_name.strip().lower()).strip("-")
    return cleaned or None


def _compute_sentiment_trend(chronological_visits: list[dict[str, Any]]) -> str:
    """Compare earliest vs latest sentiment across 2+ visits."""
    if len(chronological_visits) < 2:
        return "stable"
    first = _SENTIMENT_SCORE.get(str(chronological_visits[0].get("sentiment", "neutral")).lower(), 0)
    last = _SENTIMENT_SCORE.get(str(chronological_visits[-1].get("sentiment", "neutral")).lower(), 0)
    if last > first:
        return "improving"
    if last < first:
        return "declining"
    return "stable"


def attach_previous_visit_context(
    visit: dict[str, Any],
    existing_visits: list[dict[str, Any]],
) -> dict[str, Any]:
    """Attach `host_key` and `previous_visit_context` (if this host was visited before)."""
    host_key = make_host_key(visit.get("client_name"))
    visit["host_key"] = host_key
    if not host_key:
        visit["previous_visit_context"] = None
        return visit

    prior = [
        v for v in existing_visits
        if (v.get("host_key") or make_host_key(v.get("client_name"))) == host_key
        and v.get("id") != visit.get("id")
    ]
    if not prior:
        visit["previous_visit_context"] = {
            "is_revisit": False,
            "visit_number": 1,
            "last_visited": None,
            "last_summary": None,
            "previous_promises": [],
            "previous_risks": [],
            "previous_sentiment": None,
        }
        return visit

    # existing_visits is newest-first
    latest_prior = prior[0]
    visit["previous_visit_context"] = {
        "is_revisit": True,
        "visit_number": len(prior) + 1,
        "last_visited": latest_prior.get("created_at"),
        "last_summary": latest_prior.get("summary"),
        "previous_promises": list(latest_prior.get("promises") or []),
        "previous_risks": list(latest_prior.get("risks_or_objections") or []),
        "previous_sentiment": latest_prior.get("sentiment"),
    }
    return visit


def group_visits_by_host(visits: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Group visits (newest-first input) into host-level summaries for both portals."""
    buckets: dict[str, list[dict[str, Any]]] = {}
    for v in visits:
        key = v.get("host_key") or make_host_key(v.get("client_name")) or f"unnamed-{v.get('id', 'visit')}"
        buckets.setdefault(key, []).append(v)

    hosts: list[dict[str, Any]] = []
    for key, host_visits in buckets.items():
        # Sort newest-first reliably by created_at string
        ordered = sorted(host_visits, key=lambda x: str(x.get("created_at") or ""), reverse=True)
        chronological = list(reversed(ordered))
        latest = ordered[0]

        seen_risks: list[str] = []
        for v in ordered:
            for r in v.get("risks_or_objections") or []:
                if r not in seen_risks:
                    seen_risks.append(r)

        missing_info_count = sum(len(v.get("confidence_flags") or []) for v in ordered)

        hosts.append({
            "host_key": key,
            "host_name": latest.get("client_name") or "Unnamed Host",
            "role": latest.get("role") or "general",
            "visit_count": len(ordered),
            "first_visited": chronological[0].get("created_at"),
            "last_visited": latest.get("created_at"),
            "latest_sentiment": latest.get("sentiment") or "neutral",
            "sentiment_trend": _compute_sentiment_trend(chronological),
            "open_promises": list(latest.get("promises") or []),
            "host_promises": list(latest.get("host_promises") or []),
            "visitor_promises": list(latest.get("visitor_promises") or []),
            "active_risks": seen_risks[:6],
            "next_action": latest.get("next_action"),
            "due_date": latest.get("due_date"),
            "missing_info_count": missing_info_count,
            "visits": ordered,
        })

    hosts.sort(key=lambda h: str(h.get("last_visited") or ""), reverse=True)
    return hosts


def get_host_by_key(visits: list[dict[str, Any]], host_key: str) -> dict[str, Any] | None:
    """Return a single host summary + timeline by `host_key`."""
    target = host_key.strip().lower()
    for host in group_visits_by_host(visits):
        if host["host_key"] == target:
            return host
    return None
