from __future__ import annotations

import json
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
VISITS_FILE = BASE_DIR / "visits.json"
SAMPLES_FILE = BASE_DIR / "sample_data" / "samples.json"


def load_samples() -> list[dict[str, Any]]:
    if not SAMPLES_FILE.exists():
        return []
    return json.loads(SAMPLES_FILE.read_text(encoding="utf-8"))


def list_visits() -> list[dict[str, Any]]:
    if not VISITS_FILE.exists():
        return []
    try:
        data = json.loads(VISITS_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def save_visit(visit: dict[str, Any]) -> dict[str, Any]:
    visits = list_visits()
    visits.insert(0, visit)
    VISITS_FILE.write_text(json.dumps(visits, indent=2, ensure_ascii=False), encoding="utf-8")
    return visit


def delete_visit(visit_id: str) -> bool:
    visits = list_visits()
    filtered = [v for v in visits if v.get("id") != visit_id]
    if len(filtered) == len(visits):
        return False
    VISITS_FILE.write_text(json.dumps(filtered, indent=2, ensure_ascii=False), encoding="utf-8")
    return True
