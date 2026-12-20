"""Multi-provider free-tier LLM client adapted from PitLane AI.

Features:
- Process-wide `_Gate` concurrency & 429 cooldown limiter.
- Honors `Retry-After` headers and Gemini `retryDelay` body hints.
- `_extract_json_obj()` safely recovers JSON even if wrapped in prose/fences.
- Hard request deadline (`LLM_TIME_BUDGET_S`) + `LLMUnavailable` exception.
- Passes Gemini API key in `x-goog-api-key` header (never leaked in URL logs).
- Reads `GROQ_API_KEY` / `GEMINI_API_KEY` / `AI_PROVIDER` directly from `.env`.
"""
from __future__ import annotations

import asyncio
import base64
import json
import os
import random
import re
import time
import weakref
from typing import Any, Optional

import httpx


class LLMUnavailable(RuntimeError):
    """The LLM could not produce a usable answer within the time budget."""

    def __init__(self, message: str, usage: Optional[dict[str, int]] = None):
        super().__init__(message)
        self.usage = usage or {"llm_calls": 0, "prompt_tokens": 0, "completion_tokens": 0}


def extract_json_obj(text: str) -> dict[str, Any]:
    """Parse a JSON object from raw LLM output, tolerating fences or chatter."""
    cleaned = (text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        obj = json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if not match:
            raise
        obj = json.loads(match.group(0))
    if not isinstance(obj, dict):
        raise ValueError("LLM returned JSON that is not an object")
    return obj


class _Gate:
    """Process-wide limiter shared by every in-flight request."""

    def __init__(self, max_concurrency: int):
        self.sem = asyncio.Semaphore(max_concurrency)
        self.cooldown_until = 0.0

    async def wait_cooldown(self, deadline: float) -> None:
        while True:
            remaining = self.cooldown_until - time.monotonic()
            if remaining <= 0:
                return
            if time.monotonic() + remaining > deadline:
                raise LLMUnavailable("rate-limit cooldown would exceed the time budget")
            await asyncio.sleep(min(remaining, 1.0))

    def trip(self, seconds: float) -> None:
        self.cooldown_until = max(self.cooldown_until, time.monotonic() + seconds)


_GATES: "weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, _Gate]" = weakref.WeakKeyDictionary()


def _gate() -> _Gate:
    loop = asyncio.get_running_loop()
    g = _GATES.get(loop)
    if g is None:
        g = _Gate(max(1, int(os.getenv("LLM_MAX_CONCURRENCY", "4"))))
        _GATES[loop] = g
    return g


def _retry_delay_from(resp: httpx.Response, attempt: int) -> float:
    ra = resp.headers.get("retry-after")
    if ra:
        try:
            return min(35.0, float(ra) + random.uniform(0.2, 0.8))
        except ValueError:
            pass
    m = re.search(r'"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"', resp.text or "")
    if m:
        return min(35.0, float(m.group(1)) + random.uniform(0.2, 0.8))
    return min(25.0, 1.5 * (1.7 ** attempt)) + random.uniform(0.2, 0.6)


def _valid_key(key: str | None) -> bool:
    if not key:
        return False
    return not key.startswith("your_") and len(key.strip()) > 10


class LLMClient:
    """Free-tier LLM client for Groq (Llama 3.3 70B) and Gemini (3.5 Flash Lite)."""

    def __init__(self, provider: str, api_key: str, model: str | None = None, time_budget_s: float | None = None):
        self.provider = provider.strip().lower()
        defaults = {
            "groq": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
            "gemini": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        }
        self.model = (model or defaults.get(self.provider, "gemini-3.5-flash-lite")).strip()
        self.api_key = api_key.strip()
        self.time_budget_s = float(time_budget_s or os.getenv("LLM_TIME_BUDGET_S", "45"))

    async def chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.0,
        max_attempts: int = 4,
        audio_bytes: bytes | None = None,
        audio_mime_type: str = "audio/webm",
    ) -> tuple[dict[str, Any], dict[str, int]]:
        deadline = time.monotonic() + self.time_budget_s
        usage = {"llm_calls": 0, "prompt_tokens": 0, "completion_tokens": 0}
        gate = _gate()
        last_err: Optional[Exception] = None

        for attempt in range(max_attempts):
            try:
                await gate.wait_cooldown(deadline)
                remaining = deadline - time.monotonic()
                if remaining <= 1.0:
                    raise LLMUnavailable("time budget exhausted", usage)
                async with gate.sem:
                    text, call_usage = await self._call(
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=temperature,
                        timeout=min(35.0, remaining),
                        audio_bytes=audio_bytes,
                        audio_mime_type=audio_mime_type,
                    )
                usage["llm_calls"] += 1
                usage["prompt_tokens"] += call_usage["prompt_tokens"]
                usage["completion_tokens"] += call_usage["completion_tokens"]
                return extract_json_obj(text), usage
            except LLMUnavailable as exc:
                exc.usage = usage
                raise
            except httpx.HTTPStatusError as exc:
                last_err = exc
                status = exc.response.status_code
                if status not in (429, 500, 502, 503, 504):
                    raise LLMUnavailable(f"LLM HTTP {status}: {exc.response.text[:200]}", usage) from exc
                wait_s = _retry_delay_from(exc.response, attempt)
                if status == 429:
                    gate.trip(wait_s)
                if time.monotonic() + wait_s > deadline:
                    raise LLMUnavailable(f"LLM HTTP {status}; retry would exceed time budget", usage) from exc
                if status != 429:
                    await asyncio.sleep(wait_s)
            except (
                httpx.TimeoutException,
                httpx.ConnectError,
                httpx.ReadError,
                json.JSONDecodeError,
                ValueError,
                KeyError,
                IndexError,
            ) as exc:
                last_err = exc
                if time.monotonic() + 1.0 > deadline:
                    break
                await asyncio.sleep(min(6.0, 0.8 * (1.5 ** attempt)))

        raise LLMUnavailable(f"LLM call failed after {max_attempts} attempts: {last_err!r}", usage)

    async def _call(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
        audio_bytes: bytes | None = None,
        audio_mime_type: str = "audio/webm",
    ) -> tuple[str, dict[str, int]]:
        if self.provider == "gemini":
            return await self._call_gemini(
                system_prompt, user_prompt, temperature, timeout, audio_bytes, audio_mime_type
            )
        if self.provider == "groq":
            if audio_bytes is not None:
                raise LLMUnavailable("Groq chat_json does not accept raw audio; transcribe first with groq_transcribe().")
            return await self._call_groq(system_prompt, user_prompt, temperature, timeout)
        raise LLMUnavailable(f"Unsupported provider: {self.provider}")

    async def _call_gemini(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
        audio_bytes: bytes | None = None,
        audio_mime_type: str = "audio/webm",
    ) -> tuple[str, dict[str, int]]:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        parts: list[dict[str, Any]] = [{"text": user_prompt}]
        if audio_bytes:
            parts.append({
                "inline_data": {
                    "mime_type": audio_mime_type or "audio/webm",
                    "data": base64.b64encode(audio_bytes).decode("ascii"),
                }
            })
        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"temperature": temperature, "responseMimeType": "application/json"},
        }
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, json=payload, headers={"x-goog-api-key": self.api_key})
            resp.raise_for_status()
            data = resp.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        meta = data.get("usageMetadata", {})
        return text, {
            "prompt_tokens": int(meta.get("promptTokenCount", 0)),
            "completion_tokens": int(meta.get("candidatesTokenCount", 0)),
        }

    async def _call_groq(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        timeout: float,
    ) -> tuple[str, dict[str, int]]:
        url = "https://api.groq.com/openai/v1/chat/completions"
        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        payload = {
            "model": self.model,
            "temperature": temperature,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
        text = data["choices"][0]["message"]["content"]
        u = data.get("usage", {})
        return text, {
            "prompt_tokens": int(u.get("prompt_tokens", 0)),
            "completion_tokens": int(u.get("completion_tokens", 0)),
        }


async def groq_transcribe(audio_bytes: bytes, filename: str, api_key: str) -> dict[str, Any]:
    """Transcribe short or long (up to ~25 MB / 8+ min) Hinglish audio with Groq Whisper.

    Uses `verbose_json` to return timestamped segments and audio duration so downstream
    extraction can infer Visitor vs. Host speaker turns across long conversations.
    """
    domain_hint = (
        "Hinglish field sales and survey conversation in India between a Visitor (rep/surveyor) "
        "and a Host (shop owner/doctor/claimant). Common terms: kirana store, carton, order, "
        "cooking oil, atta, GST, UPI, invoice, payment pending, discount, competitor, stockist, "
        "clinic, doctor, samples, prescription, insurance policy, claim ID, survey, RC, FIR, rupees."
    )
    async with httpx.AsyncClient(timeout=90.0) as client:
        resp = await client.post(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {api_key}"},
            files={"file": (filename or "recording.webm", audio_bytes)},
            data={
                "model": os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3-turbo"),
                "response_format": "verbose_json",
                "prompt": domain_hint,
            },
        )
        resp.raise_for_status()
        data = resp.json()
        raw_segments = data.get("segments") or []
        segments = [
            {
                "start": seg.get("start"),
                "end": seg.get("end"),
                "text": str(seg.get("text") or "").strip(),
            }
            for seg in raw_segments
            if str(seg.get("text") or "").strip()
        ]
        duration = data.get("duration")
        return {
            "text": str(data.get("text") or "").strip(),
            "duration_seconds": float(duration) if duration is not None else None,
            "segments": segments,
        }


async def deepgram_transcribe_diarized(
    audio_bytes: bytes,
    content_type: str,
    api_key: str,
) -> dict[str, Any]:
    """Optional acoustic speaker diarization plugin via Deepgram Nova-2 (`diarize=true`).

    Activated automatically only when `DEEPGRAM_API_KEY` is set in backend/.env.
    For zero-key local GPU diarization alternatives, see WhisperX + pyannote.audio.
    """
    url = (
        "https://api.deepgram.com/v1/listen"
        "?model=nova-2&smart_format=true&diarize=true&detect_language=true&utterances=true"
    )
    async with httpx.AsyncClient(timeout=90.0) as client:
        resp = await client.post(
            url,
            headers={
                "Authorization": f"Token {api_key}",
                "Content-Type": content_type or "audio/webm",
            },
            content=audio_bytes,
        )
        resp.raise_for_status()
        data = resp.json()

    results = data.get("results") or {}
    utterances = results.get("utterances") or []
    segments = [
        {
            "start": u.get("start"),
            "end": u.get("end"),
            "speaker": f"Speaker {u.get('speaker', 0)}",
            "text": str(u.get("transcript") or "").strip(),
        }
        for u in utterances
        if str(u.get("transcript") or "").strip()
    ]
    channels = results.get("channels") or []
    full_text = ""
    if channels:
        alts = channels[0].get("alternatives") or []
        if alts:
            full_text = str(alts[0].get("transcript") or "").strip()
    if not full_text and segments:
        full_text = " ".join(s["text"] for s in segments)
    duration = (data.get("metadata") or {}).get("duration")
    return {
        "text": full_text,
        "duration_seconds": float(duration) if duration is not None else None,
        "segments": segments,
    }


def available_providers() -> list[tuple[str, str]]:
    """Return ordered (provider, api_key) fallback chain based on .env keys."""
    preferred = os.getenv("AI_PROVIDER", "groq").strip().lower()
    candidates = [
        ("groq", os.getenv("GROQ_API_KEY", "").strip()),
        ("gemini", os.getenv("GEMINI_API_KEY", "").strip()),
    ]
    if preferred == "gemini":
        candidates.reverse()
    return [(name, key) for name, key in candidates if _valid_key(key)]
