"""Authentication, per-IP rate limiting, and public-server restrictions for Zaara."""

from __future__ import annotations

from collections import deque
import json
import logging
import os
import secrets
import threading
import time
from typing import Any

from fastapi import HTTPException, Request, status
from starlette.requests import HTTPConnection

from config import Settings
from tools.registry import ToolRegistry

logger = logging.getLogger(__name__)

PUBLIC_BLOCKED_ERROR: dict[str, str] = {"error": "not available on public server"}
PUBLIC_DISABLED_TOOL_NAMES: frozenset[str] = frozenset(
    {"open_app", "play_youtube", "set_reminder"}
)
RATE_LIMIT_MAX_REQUESTS = 30
RATE_LIMIT_WINDOW_SECONDS = 60.0


class PublicToolRegistry(ToolRegistry):
    """Tool registry view that disables local desktop tools when running publicly."""

    def __init__(self, base: ToolRegistry) -> None:
        super().__init__()
        self._base = base

    def get_schemas(self) -> list[dict[str, Any]]:
        """Return OpenAI schemas excluding desktop-only tools."""
        return [
            schema
            for schema in self._base.get_schemas()
            if schema.get("function", {}).get("name") not in PUBLIC_DISABLED_TOOL_NAMES
        ]

    def list_tools(self) -> list[str]:
        """Return registered tool names excluding desktop-only tools."""
        return [
            name
            for name in self._base.list_tools()
            if name not in PUBLIC_DISABLED_TOOL_NAMES
        ]

    def dispatch(
        self,
        name: str,
        args: dict[str, Any] | str | None = None,
    ) -> str:
        """Reject desktop-only tools in public mode without running side effects."""
        if name in PUBLIC_DISABLED_TOOL_NAMES:
            logger.warning("Blocked public dispatch for local-only tool '%s'", name)
            return json.dumps(PUBLIC_BLOCKED_ERROR)
        return self._base.dispatch(name, args)


class SlidingWindowRateLimiter:
    """In-memory per-key sliding-window rate limiter."""

    def __init__(
        self,
        max_requests: int = RATE_LIMIT_MAX_REQUESTS,
        window_seconds: float = RATE_LIMIT_WINDOW_SECONDS,
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        """Return True and record hit if under limit, else False."""
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                if len(self._buckets) >= 4096:
                    self._prune_stale_locked(cutoff)
                bucket = deque()
                self._buckets[key] = bucket

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                return False

            bucket.append(now)
            return True

    def _prune_stale_locked(self, cutoff: float) -> None:
        """Evict expired entries when the IP map grows large."""
        stale_keys = [
            k
            for k, bucket in self._buckets.items()
            if not bucket or bucket[-1] <= cutoff
        ]
        for k in stale_keys:
            del self._buckets[k]


def validate_startup_settings(settings: Settings) -> None:
    """Validate required secrets when starting in public deployment mode."""
    if not settings.public_mode:
        return

    if not settings.groq_api_key.strip():
        raise RuntimeError(
            "Refusing to start public server (ZAARA_PUBLIC=1): GROQ_API_KEY is missing."
        )
    if not settings.access_token.strip():
        raise RuntimeError(
            "Refusing to start public server (ZAARA_PUBLIC=1): ZAARA_ACCESS_TOKEN is missing."
        )


def parse_cors_origins(raw: str | None) -> list[str]:
    """Parse comma-separated CORS origins, trimming whitespace, quotes, and slashes."""
    if not raw:
        return []
    cleaned_raw = raw.strip().strip("\"'")
    origins: list[str] = []
    for item in cleaned_raw.split(","):
        origin = item.strip().strip("\"'").rstrip("/")
        if not origin:
            continue
        if origin == "*":
            logger.warning("Ignoring wildcard '*' in CORS origins configuration.")
            continue
        if origin not in origins:
            origins.append(origin)
    return origins


def resolve_cors_origins_for_app(settings: Settings) -> list[str]:
    """Resolve CORS allow_origins cleanly from settings and os.environ['ZAARA_CORS_ORIGINS']."""
    origins: list[str] = []
    for item in settings.cors_origins:
        for origin in parse_cors_origins(item):
            if origin not in origins:
                origins.append(origin)

    for origin in parse_cors_origins(os.environ.get("ZAARA_CORS_ORIGINS")):
        if origin not in origins:
            origins.append(origin)

    return origins


def is_public_mode(conn: HTTPConnection) -> bool:
    """Return True when the FastAPI app is configured with ZAARA_PUBLIC=1."""
    settings: Settings | None = getattr(conn.app.state, "settings", None)
    return bool(settings and settings.public_mode)


def is_auth_required(settings: Settings | None) -> bool:
    """Return True when token auth must be enforced for API and WebSocket access."""
    if settings is None:
        return False
    return bool(settings.public_mode or settings.access_token.strip())


def tokens_match(expected: str, provided: str | None) -> bool:
    """Constant-time token comparison using secrets.compare_digest."""
    if not expected or provided is None:
        return False
    return secrets.compare_digest(
        provided.encode("utf-8"),
        expected.encode("utf-8"),
    )


def extract_bearer_token(header_value: str | None) -> str | None:
    """Extract token from an HTTP Authorization: Bearer <token> header."""
    if not header_value:
        return None
    scheme, sep, token = header_value.strip().partition(" ")
    if not sep or scheme.lower() != "bearer":
        return None
    cleaned = token.strip()
    return cleaned or None


def is_request_authorized(settings: Settings | None, provided_token: str | None) -> bool:
    """Validate an incoming token against active settings without logging it."""
    if not is_auth_required(settings):
        return True
    expected = settings.access_token.strip() if settings is not None else ""
    return tokens_match(expected, provided_token)


def require_api_auth(request: Request) -> None:
    """FastAPI dependency enforcing Bearer token authentication on /api/* routes."""
    if request.method == "OPTIONS":
        return

    settings: Settings | None = getattr(request.app.state, "settings", None)
    provided = extract_bearer_token(request.headers.get("Authorization"))
    if not is_request_authorized(settings, provided):
        logger.warning("Rejected unauthorized API request from %s", get_client_ip(request))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized.",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_client_ip(conn: HTTPConnection) -> str:
    """Resolve client IP address for per-IP rate limiting."""
    if is_public_mode(conn):
        forwarded_for = conn.headers.get("X-Forwarded-For", "").strip()
        if forwarded_for:
            first_hop = forwarded_for.split(",", 1)[0].strip()
            if first_hop:
                return first_hop
    if conn.client and conn.client.host:
        return conn.client.host
    return "unknown"


def check_rate_limit(conn: HTTPConnection, scope: str) -> bool:
    """Check and record one request against the app's per-IP 30/min limiter."""
    limiter: SlidingWindowRateLimiter | None = getattr(
        conn.app.state, "rate_limiter", None
    )
    if limiter is None:
        return True
    client_ip = get_client_ip(conn)
    return limiter.allow(f"{scope}:{client_ip}")
