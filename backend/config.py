"""Application configuration for Jarvis."""

from __future__ import annotations

import logging
import os
import socket
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

ASSISTANT_NAME: str = "Zaara"

# Verified against Groq deprecations/models (Dec 2026):
# "llama-3.3-70b-versatile" was retired for free/developer tiers on 2026-08-16.
# "openai/gpt-oss-120b" is an active free-tier production model supporting tool use.
GROQ_MODEL: str = "openai/gpt-oss-120b"

ALLOWED_APPS: dict[str, list[str]] = {
    "notepad": ["notepad.exe"],
    "calc": ["calc.exe"],
    "chrome": ["chrome.exe"],
    "vscode": ["code"],
}

ALLOWED_URLS: dict[str, str] = {
    "google": "https://www.google.com",
    "youtube": "https://www.youtube.com",
    "youtube_music": "https://music.youtube.com",
    "thehindu": "https://www.thehindu.com",
    "wikipedia": "https://en.wikipedia.org",
}

NEWS_RSS_URL: str = "https://www.thehindu.com/news/national/feeder/default.rss"
CACHE_TTL_SECONDS: int = 600
DEFAULT_HOST: str = "127.0.0.1"
LAN_HOST: str = "0.0.0.0"
DEFAULT_CORS_ORIGINS: tuple[str, ...] = (
    "http://127.0.0.1:5173",
    "http://localhost:5173",
)

DEFAULT_USER_SETTINGS: dict[str, str] = {
    "user_name": "Anbu",
    "countdown_title": "New Year 2027",
    "countdown_date": "2027-01-01",
    "tts_enabled": "false",
}
ALLOWED_SETTING_KEYS: frozenset[str] = frozenset(DEFAULT_USER_SETTINGS.keys())

DB_PATH: Path = BACKEND_DIR / "jarvis.db"
MAX_TOOL_ITERATIONS: int = 5
HTTP_TIMEOUT_SECONDS: float = 5.0
REMINDER_MAX_MINUTES: float = 1440.0
NOTES_LIST_LIMIT: int = 20

# Web search
WEB_SEARCH_TIMEOUT_SECONDS: int = 8
WEB_SEARCH_MAX_RESULTS: int = 5

# Phase 3: Multilingual semantic memory
# Primary fastembed model: "intfloat/multilingual-e5-small" (384 dims)
# Fallback sentence-transformers model (used when fastembed/onnxruntime is unavailable,
# e.g., Python 3.15 without onnxruntime wheels): "paraphrase-multilingual-MiniLM-L12-v2" (384 dims)
MEMORY_TOP_K: int = 3
MEMORY_MIN_SCORE: float = 0.35
EMBEDDING_MODEL: str = "intfloat/multilingual-e5-small"
EMBEDDING_FALLBACK_MODEL: str = "paraphrase-multilingual-MiniLM-L12-v2"


def _get_float_env(name: str, default: float) -> float:
    """Read a float environment variable, falling back to default if invalid."""
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return float(raw)
    except ValueError:
        logger.warning("Invalid float for %s=%r; using default %s", name, raw, default)
        return default


def _get_int_env(name: str, default: int) -> int:
    """Read an integer environment variable, falling back to default if invalid."""
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw)
    except ValueError:
        logger.warning("Invalid int for %s=%r; using default %s", name, raw, default)
        return default


def parse_bool_env(raw: str | None, default: bool) -> bool:
    """Parse a boolean string value, falling back to default if empty or invalid."""
    if raw is None or not raw.strip():
        return default
    normalized = raw.strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True
    if normalized in {"0", "false", "no", "off"}:
        return False
    logger.warning("Invalid boolean value %r; using default %s", raw, default)
    return default


def _get_bool_env(name: str, default: bool) -> bool:
    """Read a boolean environment variable, falling back to default if invalid."""
    return parse_bool_env(os.getenv(name), default)


WEB_SEARCH_ENABLED: bool = _get_bool_env("WEB_SEARCH_ENABLED", True)


def _is_lan_enabled() -> bool:
    """Return True when LAN access is enabled via JARVIS_LAN=1."""
    return os.getenv("JARVIS_LAN", "").strip() == "1"


def _is_public_enabled() -> bool:
    """Return True when public deployment mode is enabled via ZAARA_PUBLIC=1."""
    return os.getenv("ZAARA_PUBLIC", "").strip() == "1"


def _detect_lan_ip() -> str | None:
    """Return the machine's non-loopback LAN IPv4 address if detectable."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("8.8.8.8", 80))
            ip = sock.getsockname()[0]
            if ip and not ip.startswith("127.") and ip != "0.0.0.0":
                return ip
    except OSError:
        pass

    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = str(info[4][0])
            if ip and not ip.startswith("127.") and ip != "0.0.0.0":
                return ip
    except OSError:
        pass

    return None


def _parse_cors_origins(raw: str | None) -> tuple[str, ...]:
    """Parse comma-separated CORS origins, trimming whitespace and rejecting wildcards."""
    if not raw:
        return ()
    origins: list[str] = []
    for item in raw.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned == "*":
            logger.warning("Ignoring wildcard '*' in CORS origins configuration.")
            continue
        if cleaned and cleaned not in origins:
            origins.append(cleaned)
    return tuple(origins)


def resolve_host(
    lan_enabled: bool | None = None,
    public_enabled: bool | None = None,
) -> str:
    """Return `0.0.0.0` when public or LAN access is enabled, otherwise `127.0.0.1`."""
    public = _is_public_enabled() if public_enabled is None else public_enabled
    lan = _is_lan_enabled() if lan_enabled is None else lan_enabled
    return LAN_HOST if (public or lan) else DEFAULT_HOST


def resolve_cors_origins(
    lan_enabled: bool | None = None,
    raw_origins: str | None = None,
    *,
    public_enabled: bool | None = None,
) -> tuple[str, ...]:
    """Build allowed CORS origins; public mode reads ZAARA_CORS_ORIGINS only (default empty)."""
    public = _is_public_enabled() if public_enabled is None else public_enabled
    if public:
        public_raw = (
            os.getenv("ZAARA_CORS_ORIGINS") if raw_origins is None else raw_origins
        )
        return _parse_cors_origins(public_raw)

    enabled = _is_lan_enabled() if lan_enabled is None else lan_enabled
    env_origins = (
        os.getenv("JARVIS_CORS_ORIGINS") if raw_origins is None else raw_origins
    )

    origins: list[str] = list(DEFAULT_CORS_ORIGINS)
    for origin in _parse_cors_origins(env_origins):
        if origin not in origins:
            origins.append(origin)
    for origin in _parse_cors_origins(os.getenv("ZAARA_CORS_ORIGINS")):
        if origin not in origins:
            origins.append(origin)

    if enabled:
        lan_ip = _detect_lan_ip()
        if lan_ip:
            lan_origin = f"http://{lan_ip}:5173"
            if lan_origin not in origins:
                origins.append(lan_origin)

    return tuple(origins)


HOST: str = resolve_host()
CORS_ORIGINS: tuple[str, ...] = resolve_cors_origins()


@dataclass(frozen=True, slots=True)
class Settings:
    """Runtime settings for the Jarvis assistant."""

    # Phase 1: Audio, STT, TTS
    whisper_model: str = "small"
    whisper_fallback_model: str = "base"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"

    sample_rate: int = 16000
    channels: int = 1
    chunk_duration_sec: float = 0.1
    rms_threshold: float = 0.015
    silence_duration_sec: float = 1.2
    speech_start_timeout_sec: float = 8.0
    max_record_seconds: float = 30.0
    pre_roll_seconds: float = 0.4

    tts_voice_en: str = "en-US-AriaNeural"
    tts_voice_ta: str = "ta-IN-PallaviNeural"

    exit_phrases: tuple[str, ...] = ("exit", "bye")
    data_dir: Path = BACKEND_DIR / "data"
    log_level: str = "INFO"

    # Phase 2: Brain, LLM, Tools, SQLite
    groq_api_key: str = ""
    groq_model: str = GROQ_MODEL
    max_tool_iterations: int = MAX_TOOL_ITERATIONS
    http_timeout_sec: float = HTTP_TIMEOUT_SECONDS
    db_path: Path = DB_PATH
    reminder_max_minutes: float = REMINDER_MAX_MINUTES
    notes_list_limit: int = NOTES_LIST_LIMIT
    web_search_enabled: bool = WEB_SEARCH_ENABLED
    allowed_apps: dict[str, list[str]] = field(
        default_factory=lambda: {k: list(v) for k, v in ALLOWED_APPS.items()}
    )

    # Phase 3: Memory
    memory_top_k: int = MEMORY_TOP_K
    memory_min_score: float = MEMORY_MIN_SCORE
    embedding_model: str = EMBEDDING_MODEL
    embedding_fallback_model: str = EMBEDDING_FALLBACK_MODEL

    # Server / network / public security
    host: str = DEFAULT_HOST
    cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS
    public_mode: bool = False
    access_token: str = ""

    @classmethod
    def from_env(cls, env_file: Path | None = None) -> Settings:
        """Load settings from `.env` and environment variables."""
        target_env = env_file if env_file is not None else BACKEND_DIR / ".env"
        if target_env.exists():
            load_dotenv(dotenv_path=target_env, override=False)
        else:
            load_dotenv(override=False)

        return cls(
            whisper_model=os.getenv("JARVIS_WHISPER_MODEL", "small").strip() or "small",
            whisper_fallback_model=(
                os.getenv("JARVIS_WHISPER_FALLBACK_MODEL", "base").strip() or "base"
            ),
            whisper_device=os.getenv("JARVIS_WHISPER_DEVICE", "cpu").strip() or "cpu",
            whisper_compute_type=(
                os.getenv("JARVIS_WHISPER_COMPUTE_TYPE", "int8").strip() or "int8"
            ),
            sample_rate=_get_int_env("JARVIS_SAMPLE_RATE", 16000),
            channels=_get_int_env("JARVIS_CHANNELS", 1),
            chunk_duration_sec=_get_float_env("JARVIS_CHUNK_DURATION", 0.1),
            rms_threshold=_get_float_env("JARVIS_RMS_THRESHOLD", 0.015),
            silence_duration_sec=_get_float_env("JARVIS_SILENCE_DURATION", 1.2),
            speech_start_timeout_sec=_get_float_env("JARVIS_SPEECH_START_TIMEOUT", 8.0),
            max_record_seconds=_get_float_env("JARVIS_MAX_RECORD_SECONDS", 30.0),
            pre_roll_seconds=_get_float_env("JARVIS_PRE_ROLL_SECONDS", 0.4),
            tts_voice_en=os.getenv("JARVIS_TTS_VOICE_EN", "en-US-AriaNeural").strip()
            or "en-US-AriaNeural",
            tts_voice_ta=os.getenv("JARVIS_TTS_VOICE_TA", "ta-IN-PallaviNeural").strip()
            or "ta-IN-PallaviNeural",
            data_dir=Path(os.getenv("JARVIS_DATA_DIR", str(BACKEND_DIR / "data"))),
            log_level=os.getenv("JARVIS_LOG_LEVEL", "INFO").strip().upper() or "INFO",
            groq_api_key=os.getenv("GROQ_API_KEY", "").strip(),
            groq_model=os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or GROQ_MODEL,
            max_tool_iterations=_get_int_env(
                "JARVIS_MAX_TOOL_ITERATIONS", MAX_TOOL_ITERATIONS
            ),
            http_timeout_sec=_get_float_env(
                "JARVIS_HTTP_TIMEOUT_SECONDS", HTTP_TIMEOUT_SECONDS
            ),
            db_path=Path(os.getenv("JARVIS_DB_PATH", str(DB_PATH))),
            reminder_max_minutes=_get_float_env(
                "JARVIS_REMINDER_MAX_MINUTES", REMINDER_MAX_MINUTES
            ),
            notes_list_limit=_get_int_env("JARVIS_NOTES_LIST_LIMIT", NOTES_LIST_LIMIT),
            web_search_enabled=_get_bool_env("WEB_SEARCH_ENABLED", WEB_SEARCH_ENABLED),
            memory_top_k=_get_int_env(
                "MEMORY_TOP_K",
                _get_int_env("JARVIS_MEMORY_TOP_K", MEMORY_TOP_K),
            ),
            memory_min_score=_get_float_env(
                "MEMORY_MIN_SCORE",
                _get_float_env("JARVIS_MEMORY_MIN_SCORE", MEMORY_MIN_SCORE),
            ),
            embedding_model=(
                os.getenv("EMBEDDING_MODEL")
                or os.getenv("JARVIS_EMBEDDING_MODEL")
                or EMBEDDING_MODEL
            ).strip()
            or EMBEDDING_MODEL,
            embedding_fallback_model=(
                os.getenv("EMBEDDING_FALLBACK_MODEL")
                or os.getenv("JARVIS_EMBEDDING_FALLBACK_MODEL")
                or EMBEDDING_FALLBACK_MODEL
            ).strip()
            or EMBEDDING_FALLBACK_MODEL,
            host=resolve_host(),
            cors_origins=resolve_cors_origins(),
            public_mode=_is_public_enabled(),
            access_token=os.getenv("ZAARA_ACCESS_TOKEN", "").strip(),
        )
