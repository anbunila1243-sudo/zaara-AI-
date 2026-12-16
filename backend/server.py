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

# Ensure backend/ imports resolve regardless of working directory.
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from brain import Brain  # noqa: E402
from config import Settings  # noqa: E402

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
    return Brain(settings=settings, on_tool_call=emit_tool_call)


def create_app(
    *,
    settings: Settings | None = None,
    brain_factory: Callable[..., Any] | None = None,
) -> FastAPI:
    """Create and configure the FastAPI application."""
    application = FastAPI(title="Jarvis Assistant Server")
    application.state.settings = settings or Settings.from_env()
    application.state.brain_factory = brain_factory

    @application.get("/health")
    async def health() -> dict[str, str]:
        """Health check endpoint."""
        return {"status": "ok"}

    @application.websocket("/ws")
    async def websocket_endpoint(websocket: WebSocket) -> None:
        """Handle interactive text turns over WebSocket with state and tool events."""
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

    cfg = Settings.from_env()
    logging.basicConfig(
        level=getattr(logging, cfg.log_level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    uvicorn.run(app, host="127.0.0.1", port=8000)
