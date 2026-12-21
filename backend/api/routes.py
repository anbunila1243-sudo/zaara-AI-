"""REST API routes for system telemetry, news, weather, todos, events, settings, and launchers."""

from __future__ import annotations

import hashlib
import logging
import os
from pathlib import Path
import time
from typing import Any
import webbrowser
import xml.etree.ElementTree as ET

import edge_tts
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
import psutil
from pydantic import BaseModel
import requests

from config import (
    ALLOWED_APPS,
    ALLOWED_URLS,
    CACHE_TTL_SECONDS,
    DB_PATH,
    HTTP_TIMEOUT_SECONDS,
    NEWS_RSS_URL,
)
from security import (
    PUBLIC_BLOCKED_ERROR,
    check_rate_limit,
    is_public_mode,
    require_api_auth,
)
from storage.events import create_event, delete_event, list_events
from storage.settings import get_settings, set_setting
from storage.todos import create_todo, delete_todo, list_todos, update_todo
from tools.apps import open_app
from tools.weather import fetch_weather_data

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api",
    tags=["dashboard"],
    dependencies=[Depends(require_api_auth)],
)

TTS_MAX_CHARS = 1000
TTS_RATE = "-5%"
TTS_PITCH = "+0Hz"
_TTS_CACHE_MAX = 50


class TodoCreate(BaseModel):
    text: str


class TodoPatch(BaseModel):
    done: bool | None = None
    text: str | None = None


class EventCreate(BaseModel):
    title: str
    date: str
    time: str | None = None
    notes: str = ""


class SettingUpdate(BaseModel):
    key: str
    value: str


class OpenUrlRequest(BaseModel):
    target: str


class OpenAppRequest(BaseModel):
    name: str


class TtsRequest(BaseModel):
    text: str


def _db_path(request: Request) -> Path:
    settings = getattr(request.app.state, "settings", None)
    return Path(settings.db_path) if settings is not None else DB_PATH


def _allowed_apps(request: Request) -> dict[str, list[str]]:
    settings = getattr(request.app.state, "settings", None)
    if settings is not None and getattr(settings, "allowed_apps", None):
        return settings.allowed_apps
    return ALLOWED_APPS


def _system_drive_path() -> str:
    if os.name == "nt":
        drive = os.environ.get("SystemDrive", "C:")
        return f"{drive}\\"
    return "/"


def _read_cache(request: Request, attr: str) -> Any | None:
    entry = getattr(request.app.state, attr, None)
    if entry is None:
        return None
    expires_at, payload = entry
    if time.monotonic() >= expires_at:
        setattr(request.app.state, attr, None)
        return None
    return payload


def _write_cache(request: Request, attr: str, payload: Any) -> None:
    setattr(
        request.app.state,
        attr,
        (time.monotonic() + CACHE_TTL_SECONDS, payload),
    )


def parse_rss_items(xml_text: str, limit: int = 5) -> list[dict[str, str]]:
    """Parse RSS XML string into up to `limit` items with title, link, and published."""
    root = ET.fromstring(xml_text)
    items: list[dict[str, str]] = []
    for node in root.findall(".//item"):
        title = (node.findtext("title") or "").strip()
        link = (node.findtext("link") or "").strip()
        published = (node.findtext("pubDate") or "").strip()
        if not title or not link:
            continue
        items.append({"title": title, "link": link, "published": published})
        if len(items) >= limit:
            break
    return items


@router.get("/system")
def get_system_snapshot(request: Request) -> dict[str, Any]:
    """Return non-blocking psutil CPU, RAM, disk, and battery metrics."""
    if is_public_mode(request):
        return {
            "cpu_percent": None,
            "ram_percent": None,
            "disk_percent": None,
            "battery": None,
            "note": "not available on public server",
        }

    cpu = round(float(psutil.cpu_percent(interval=None)), 1)
    ram = round(float(psutil.virtual_memory().percent), 1)
    disk = round(float(psutil.disk_usage(_system_drive_path()).percent), 1)

    battery_info: dict[str, Any] | None = None
    try:
        batt = psutil.sensors_battery()
    except Exception:  # noqa: BLE001 - platform sensor quirks must not break endpoint
        batt = None

    if batt is not None:
        battery_info = {
            "percent": round(float(batt.percent), 1),
            "charging": bool(batt.power_plugged),
        }

    return {
        "cpu_percent": cpu,
        "ram_percent": ram,
        "disk_percent": disk,
        "battery": battery_info,
    }


@router.get("/weather")
def get_chennai_weather(request: Request) -> dict[str, Any]:
    """Return cached Chennai weather from Open-Meteo or an unavailable marker."""
    cached = _read_cache(request, "weather_cache")
    if cached is not None:
        return cached

    try:
        data = fetch_weather_data("Chennai")
    except Exception as exc:  # noqa: BLE001 - degrade gracefully
        logger.warning("Weather API fetch failed: %s", exc)
        return {"error": "unavailable"}

    if not data:
        return {"error": "unavailable"}

    _write_cache(request, "weather_cache", data)
    return data


@router.get("/news")
def get_national_news(request: Request) -> dict[str, Any]:
    """Return cached top 5 headlines from The Hindu national RSS feed."""
    cached = _read_cache(request, "news_cache")
    if cached is not None:
        return cached

    try:
        resp = requests.get(NEWS_RSS_URL, timeout=HTTP_TIMEOUT_SECONDS)
        resp.raise_for_status()
        items = parse_rss_items(resp.text, limit=5)
    except Exception as exc:  # noqa: BLE001 - never return 500 for upstream feed failures
        logger.warning("News RSS fetch/parse failed: %s", exc)
        return {"items": [], "error": "unavailable"}

    payload = {"items": items, "source": "The Hindu"}
    _write_cache(request, "news_cache", payload)
    return payload


@router.get("/todos")
def get_todos_route(request: Request) -> dict[str, Any]:
    """List saved todos."""
    return {"items": list_todos(_db_path(request))}


@router.post("/todos", status_code=status.HTTP_201_CREATED)
def create_todo_route(payload: TodoCreate, request: Request) -> dict[str, Any]:
    """Create a new todo item."""
    try:
        return create_todo(payload.text, db_path=_db_path(request))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.patch("/todos/{todo_id}")
def update_todo_route(
    todo_id: int,
    payload: TodoPatch,
    request: Request,
) -> dict[str, Any]:
    """Toggle done status or edit todo text."""
    try:
        updated = update_todo(
            todo_id,
            done=payload.done,
            text=payload.text,
            db_path=_db_path(request),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if updated is None:
        raise HTTPException(status_code=404, detail="Todo not found.")
    return updated


@router.delete("/todos/{todo_id}")
def delete_todo_route(todo_id: int, request: Request) -> dict[str, Any]:
    """Delete a todo item."""
    if not delete_todo(todo_id, db_path=_db_path(request)):
        raise HTTPException(status_code=404, detail="Todo not found.")
    return {"deleted": True, "id": todo_id}


@router.get("/events")
def get_events_route(request: Request) -> dict[str, Any]:
    """List local calendar events ordered by date and time."""
    return {"items": list_events(_db_path(request))}


@router.post("/events", status_code=status.HTTP_201_CREATED)
def create_event_route(payload: EventCreate, request: Request) -> dict[str, Any]:
    """Create a local calendar event."""
    try:
        return create_event(
            title=payload.title,
            date=payload.date,
            time=payload.time,
            notes=payload.notes,
            db_path=_db_path(request),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/events/{event_id}")
def delete_event_route(event_id: int, request: Request) -> dict[str, Any]:
    """Delete a local calendar event."""
    if not delete_event(event_id, db_path=_db_path(request)):
        raise HTTPException(status_code=404, detail="Event not found.")
    return {"deleted": True, "id": event_id}


@router.get("/settings")
def get_settings_route(request: Request) -> dict[str, Any]:
    """Return user settings plus read-only app and website allowlists."""
    public = is_public_mode(request)
    return {
        "settings": get_settings(_db_path(request)),
        "allowed_apps": [] if public else sorted(_allowed_apps(request).keys()),
        "allowed_urls": {} if public else dict(ALLOWED_URLS),
    }


@router.put("/settings")
def put_settings_route(payload: SettingUpdate, request: Request) -> dict[str, Any]:
    """Update one allowlisted user setting key."""
    try:
        updated = set_setting(payload.key, payload.value, db_path=_db_path(request))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"key": payload.key.strip(), "settings": updated}


@router.post("/open-url")
def open_allowlisted_url(payload: OpenUrlRequest, request: Request) -> Any:
    """Open one of the fixed allowlisted HTTPS URLs in the default browser."""
    if is_public_mode(request):
        return JSONResponse(status_code=403, content=PUBLIC_BLOCKED_ERROR)

    key = payload.target.strip().lower()
    url = ALLOWED_URLS.get(key)
    if url is None:
        raise HTTPException(
            status_code=400,
            detail=f"Target '{payload.target}' is not allowed.",
        )

    logger.info("Opening allowlisted URL target '%s'", key)
    webbrowser.open(url)
    return {"opened": key, "url": url}


@router.post("/open-app")
def open_allowlisted_app(payload: OpenAppRequest, request: Request) -> Any:
    """Launch an allowlisted local desktop application via existing tool allowlist."""
    if is_public_mode(request):
        return JSONResponse(status_code=403, content=PUBLIC_BLOCKED_ERROR)

    try:
        message = open_app(payload.name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"opened": payload.name.strip().lower(), "message": message}


def _select_tts_voice(text: str) -> str:
    """Select Tamil or English neural voice based on Tamil script presence."""
    if any("\u0B80" <= ch <= "\u0BFF" for ch in text):
        return "ta-IN-PallaviNeural"
    return "en-US-AriaNeural"


@router.post("/tts")
async def synthesize_tts_route(payload: TtsRequest, request: Request) -> Response:
    """Synthesize text into MP3 bytes using edge-tts, cached by text and voice hash."""
    if not check_rate_limit(request, "tts"):
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded (max 30 requests per minute).",
        )

    cleaned = payload.text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if len(cleaned) > TTS_MAX_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"Text must be at most {TTS_MAX_CHARS} characters.",
        )

    voice = _select_tts_voice(cleaned)
    cache_key = hashlib.sha256(f"{voice}:{cleaned}".encode("utf-8")).hexdigest()
    cache: dict[str, bytes] | None = getattr(request.app.state, "tts_cache", None)
    if cache is None:
        cache = {}
        request.app.state.tts_cache = cache

    cached_audio = cache.get(cache_key)
    if cached_audio is not None:
        return Response(
            content=cached_audio,
            media_type="audio/mpeg",
            headers={"Cache-Control": "no-store"},
        )

    try:
        communicate = edge_tts.Communicate(
            cleaned, voice, rate=TTS_RATE, pitch=TTS_PITCH
        )
        chunks: list[bytes] = []
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio":
                data = chunk.get("data")
                if isinstance(data, (bytes, bytearray)):
                    chunks.append(bytes(data))
        audio_bytes = b"".join(chunks)
    except Exception as exc:  # noqa: BLE001 - surface synthesis failure cleanly
        logger.warning("edge-tts synthesis failed: %s", exc)
        raise HTTPException(status_code=502, detail="TTS synthesis failed.") from exc

    if not audio_bytes:
        raise HTTPException(status_code=502, detail="TTS produced no audio.")

    while len(cache) >= _TTS_CACHE_MAX:
        cache.pop(next(iter(cache)))
    cache[cache_key] = audio_bytes
    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )
