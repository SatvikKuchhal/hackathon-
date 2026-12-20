from __future__ import annotations

import os
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from ai_pipeline import (
    analyze_audio,
    analyze_transcript,
    build_manager_summary,
    get_active_provider,
)
from hosts import attach_previous_visit_context, get_host_by_key, group_visits_by_host
from storage import delete_visit, list_visits, load_samples, save_visit

load_dotenv()

app = FastAPI(title="FieldNote AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "provider": get_active_provider()}


@app.post("/api/analyze")
async def analyze(
    audio: UploadFile | None = File(default=None),
    transcript: str | None = Form(default=None),
    role_hint: str | None = Form(default=None),
):
    if not audio and not (transcript and transcript.strip()):
        raise HTTPException(
            status_code=400,
            detail="Provide either an 'audio' file or a non-empty 'transcript' text field.",
        )

    try:
        if audio:
            audio_bytes = await audio.read()
            if not audio_bytes:
                raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
            visit = await analyze_audio(
                audio_bytes=audio_bytes,
                filename=audio.filename or "recording.webm",
                content_type=audio.content_type or "audio/webm",
                role_hint=role_hint,
            )
        else:
            visit = await analyze_transcript(transcript=transcript or "", role_hint=role_hint)
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"AI provider error ({get_active_provider()}): {exc}",
        ) from exc

    attach_previous_visit_context(visit, list_visits())
    save_visit(visit)
    return visit


@app.get("/api/visits")
def get_visits():
    return {"visits": list_visits()}


@app.get("/api/hosts")
def get_hosts():
    """Return visited hosts grouped by normalized host_key with timeline & promise rollups."""
    return {"hosts": group_visits_by_host(list_visits())}


@app.get("/api/hosts/{host_key}")
def get_host_detail(host_key: str):
    """Return full visit history & re-visit brief for a single host."""
    host = get_host_by_key(list_visits(), host_key)
    if not host:
        raise HTTPException(status_code=404, detail=f"Host '{host_key}' not found.")
    return host


@app.delete("/api/visits/{visit_id}")
def remove_visit(visit_id: str):
    deleted = delete_visit(visit_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Visit '{visit_id}' not found.")
    return {"deleted": True, "id": visit_id}


@app.get("/api/samples")
def get_samples():
    return {"samples": load_samples()}


@app.get("/api/manager-summary")
def manager_summary():
    return build_manager_summary(list_visits())
