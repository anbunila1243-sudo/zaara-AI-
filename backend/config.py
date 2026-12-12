"""Application configuration for Jarvis."""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent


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


@dataclass(frozen=True, slots=True)
class Settings:
    """Runtime settings for the Jarvis assistant."""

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
        )
