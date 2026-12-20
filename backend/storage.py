"""Thread-safe atomic JSON storage for FieldNote AI visits."""
from __future__ import annotations

import json
import os
import threading
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
VISITS_FILE = BASE_DIR / "visits.json"
SAMPLES_FILE = BASE_DIR / "sample_data" / "samples.json"
_LOCK = threading.Lock()


def _atomic_write_json(path: Path, payload: Any) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def load_samples() -> list[dict[str, Any]]:
    if not SAMPLES_FILE.exists():
        return []
    return json.loads(SAMPLES_FILE.read_text(encoding="utf-8"))


def list_visits() -> list[dict[str, Any]]:
    with _LOCK:
        if not VISITS_FILE.exists():
            return []
        try:
            data = json.loads(VISITS_FILE.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except json.JSONDecodeError:
            return []


def save_visit(visit: dict[str, Any]) -> dict[str, Any]:
    with _LOCK:
        visits: list[dict[str, Any]] = []
        if VISITS_FILE.exists():
            try:
                data = json.loads(VISITS_FILE.read_text(encoding="utf-8"))
                if isinstance(data, list):
                    visits = data
            except json.JSONDecodeError:
                visits = []
        visits.insert(0, visit)
        _atomic_write_json(VISITS_FILE, visits)
        return visit


def delete_visit(visit_id: str) -> bool:
    with _LOCK:
        if not VISITS_FILE.exists():
            return False
        try:
            visits = json.loads(VISITS_FILE.read_text(encoding="utf-8"))
            if not isinstance(visits, list):
                return False
        except json.JSONDecodeError:
            return False
        filtered = [v for v in visits if v.get("id") != visit_id]
        if len(filtered) == len(visits):
            return False
        _atomic_write_json(VISITS_FILE, filtered)
        return True
