"""Run all 12 raw audio clips against the live FieldNote AI Worker API and save outputs."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import httpx

BASE_URL = "https://fieldnote-ai-backend.yashawachar101.workers.dev"
AUDIO_DIR = Path(r"c:\Users\satvi\Desktop\audio")
EVAL_DIR = Path(__file__).resolve().parent
GOLD_FILE = EVAL_DIR / "gold_outputs.json"
OUT_FILE = EVAL_DIR / "model_outputs.json"


def login(client: httpx.Client, email: str, password: str) -> str:
    r = client.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": password})
    r.raise_for_status()
    return r.json()["token"]


def main() -> None:
    if len(sys.argv) < 3:
        raise SystemExit("Usage: python run_benchmark.py <email> <password>")
    email = sys.argv[1]
    password = sys.argv[2]

    gold = json.loads(GOLD_FILE.read_text(encoding="utf-8"))
    clips = gold["clips"]

    results: list[dict] = []
    if OUT_FILE.exists():
        try:
            existing = json.loads(OUT_FILE.read_text(encoding="utf-8"))
            if isinstance(existing, dict) and isinstance(existing.get("results"), list):
                results = existing["results"]
        except Exception:
            results = []

    done_ids = {r["clip_id"] for r in results if r.get("status") == "ok"}

    with httpx.Client(timeout=180.0) as client:
        health = client.get(f"{BASE_URL}/api/health").json()
        print(f"[HEALTH] {health}", flush=True)

        token = login(client, email, password)
        print(f"[AUTH] Logged in as {email}", flush=True)

        headers = {"Authorization": f"Bearer {token}"}

        for clip in clips:
            clip_id = clip["clip_id"]
            if clip_id in done_ids:
                print(f"[SKIP] {clip_id} already captured", flush=True)
                continue

            audio_path = AUDIO_DIR / clip["file_name"]
            if not audio_path.exists():
                print(f"[MISSING] {clip_id}: {audio_path}", flush=True)
                results.append({"clip_id": clip_id, "file_name": clip["file_name"], "status": "missing_file"})
                continue

            print(f"[RUN] {clip_id}: {clip['file_name']} ({audio_path.stat().st_size} bytes) ...", flush=True)
            t0 = time.monotonic()
            try:
                with audio_path.open("rb") as f:
                    files = {"audio": (audio_path.name, f, "audio/mp4")}
                    # Intentionally pass no role_hint so we evaluate real auto-classification too
                    r = client.post(f"{BASE_URL}/api/analyze", headers=headers, files=files)
                elapsed = round(time.monotonic() - t0, 2)
                if r.status_code == 200:
                    data = r.json()
                    entry = {
                        "clip_id": clip_id,
                        "file_name": clip["file_name"],
                        "status": "ok",
                        "http_status": 200,
                        "elapsed_seconds": elapsed,
                        "visit_id": data.get("id"),
                        "output": data,
                    }
                    print(
                        f"  [OK] {elapsed}s | role={data.get('role')} | client={data.get('client_name')} "
                        f"| sent={data.get('sentiment')} | due={data.get('due_date')} "
                        f"| mode={data.get('speaker_mode')} | flags={len(data.get('confidence_flags') or [])}",
                        flush=True,
                    )
                else:
                    entry = {
                        "clip_id": clip_id,
                        "file_name": clip["file_name"],
                        "status": "error",
                        "http_status": r.status_code,
                        "elapsed_seconds": elapsed,
                        "error": r.text[:500],
                    }
                    print(f"  [ERR] HTTP {r.status_code} ({elapsed}s): {r.text[:200]}", flush=True)
            except Exception as exc:
                elapsed = round(time.monotonic() - t0, 2)
                entry = {
                    "clip_id": clip_id,
                    "file_name": clip["file_name"],
                    "status": "exception",
                    "elapsed_seconds": elapsed,
                    "error": repr(exc),
                }
                print(f"  [EXC] ({elapsed}s): {exc!r}", flush=True)

            # Replace any prior failed attempt for same clip_id
            results = [x for x in results if x.get("clip_id") != clip_id]
            results.append(entry)
            results.sort(key=lambda x: x["clip_id"])

            OUT_FILE.write_text(
                json.dumps(
                    {
                        "base_url": BASE_URL,
                        "provider_info": health,
                        "tested_as": email,
                        "captured_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
                        "results": results,
                    },
                    indent=2,
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            # Small pause to stay gentle on free-tier rate limits
            time.sleep(1.5)

    ok_count = sum(1 for r in results if r.get("status") == "ok")
    print(f"\n[DONE] {ok_count}/{len(clips)} clips succeeded. Saved to {OUT_FILE}", flush=True)


if __name__ == "__main__":
    main()
