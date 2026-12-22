"""FastAPI WebSocket server for Jarvis web dashboard."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import json
import logging
from pathlib import Path
import sys
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

# Ensure backend/ imports resolve regardless of working directory.
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from api.routes import router as api_router  # noqa: E402
from brain import Brain  # noqa: E402
from config import Settings  # noqa: E402
from security import (  # noqa: E402
    PublicToolRegistry,
    SlidingWindowRateLimiter,
    check_rate_limit,
    is_request_authorized,
    resolve_cors_origins_for_app,
    validate_startup_settings,
)
from storage.db import init_db  # noqa: E402
from tools.registry import default_registry  # noqa: E402

logger = logging.getLogger(__name__)


def _build_connection_brain(
    app: FastAPI,
    emit_tool_call: Callable[[str, str], None],
) -> Any:
    """Create a Brain instance wired with the WebSocket tool-call emitter."""
    factory = getattr(app.state, "brain_factory", None)
    if factory is not None:
        try:
            return factory(on_tool_call=emit_tool_call)
        except TypeError:
            instance = factory()
            if hasattr(instance, "on_tool_call"):
                instance.on_tool_call = emit_tool_call
            return instance

    settings = getattr(app.state, "settings", None)
    registry = (
        PublicToolRegistry(default_registry)
        if settings is not None and settings.public_mode
        else None
    )
    return Brain(settings=settings, registry=registry, on_tool_call=emit_tool_call)


def create_app(
    *,
    settings: Settings | None = None,
    brain_factory: Callable[..., Any] | None = None,
) -> FastAPI:
    """Create and configure the FastAPI application."""
    application = FastAPI(title="Zaara")
    active_settings = settings or Settings.from_env()
    validate_startup_settings(active_settings)
    application.state.settings = active_settings
    application.state.brain_factory = brain_factory
    application.state.rate_limiter = SlidingWindowRateLimiter()
    application.state.weather_cache = None
    application.state.news_cache = None
    init_db(active_settings.db_path)

    cors_origins = resolve_cors_origins_for_app(active_settings)
    if not logging.getLogger().handlers and not logger.handlers:
        logging.basicConfig(
            level=getattr(logging, active_settings.log_level.upper(), logging.INFO),
            format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        )
    logger.info("CORS allow_origins configured: %s", cors_origins)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
        allow_credentials=False,
    )
    application.include_router(api_router)

    @application.get("/health")
    async def health() -> dict[str, str]:
        """Health check endpoint."""
        return {"status": "ok"}

    @application.websocket("/ws")
    async def websocket_endpoint(websocket: WebSocket) -> None:
        """Handle interactive text turns over WebSocket with state and tool events."""
        provided_token = websocket.query_params.get("token")
        if not is_request_authorized(application.state.settings, provided_token):
            logger.warning("Rejected unauthorized WebSocket connection")
            await websocket.close(code=1008)
            return

        await websocket.accept()
        history: list[dict[str, Any]] = []
        loop = asyncio.get_running_loop()

        def emit_tool_call(name: str, result: str) -> None:
            future = asyncio.run_coroutine_threadsafe(
                websocket.send_json(
                    {
                        "type": "tool_call",
                        "name": name,
                        "result": result,
                    }
                ),
                loop,
            )
            future.result()

        brain = _build_connection_brain(application, emit_tool_call)
        logger.info("WebSocket client connected")

        try:
            while True:
                raw_message = await websocket.receive_text()
                try:
                    payload = json.loads(raw_message)
                except json.JSONDecodeError:
                    await websocket.send_json(
                        {"type": "error", "message": "Invalid JSON message."}
                    )
                    continue

                if not isinstance(payload, dict) or payload.get("type") != "user_text":
                    await websocket.send_json(
                        {"type": "error", "message": "Unsupported message type."}
                    )
                    continue

                user_text = str(payload.get("text", "")).strip()
                if not user_text:
                    continue

                if not check_rate_limit(websocket, "ws"):
                    await websocket.send_json(
                        {
                            "type": "error",
                            "message": "Rate limit exceeded (max 30 requests per minute).",
                        }
                    )
                    continue

                history.append({"role": "user", "content": user_text})
                await websocket.send_json({"type": "state", "value": "thinking"})

                try:
                    reply = await asyncio.to_thread(brain.run_turn, history)
                except Exception as exc:  # noqa: BLE001 - keep WebSocket alive on turn failure
                    logger.exception("WebSocket turn failed")
                    history.pop()
                    await websocket.send_json({"type": "error", "message": str(exc)})
                else:
                    history.append({"role": "assistant", "content": reply})
                    await websocket.send_json({"type": "reply", "text": reply})
                finally:
                    await websocket.send_json({"type": "state", "value": "idle"})
        except WebSocketDisconnect:
            logger.info("WebSocket client disconnected")

    return application


app = create_app()

if __name__ == "__main__":
    import uvicorn

    cfg = app.state.settings
    logging.basicConfig(
        level=getattr(logging, cfg.log_level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    uvicorn.run(app, host=cfg.host, port=8000)
