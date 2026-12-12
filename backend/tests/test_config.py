"""Tests for configuration loading."""

from __future__ import annotations

from pathlib import Path

from config import Settings


def test_settings_defaults() -> None:
    """Verify low-RAM Whisper defaults and bilingual TTS voices."""
    settings = Settings()
    assert settings.whisper_model == "small"
    assert settings.whisper_fallback_model == "base"
    assert settings.whisper_compute_type == "int8"
    assert settings.tts_voice_en == "en-US-AriaNeural"
    assert settings.tts_voice_ta == "ta-IN-PallaviNeural"


def test_settings_from_env_file(tmp_path: Path, monkeypatch) -> None:
    """Verify .env overrides are respected and invalid numbers fall back safely."""
    for key in (
        "JARVIS_WHISPER_MODEL",
        "JARVIS_WHISPER_FALLBACK_MODEL",
        "JARVIS_RMS_THRESHOLD",
        "JARVIS_SILENCE_DURATION",
    ):
        monkeypatch.delenv(key, raising=False)

    env_file = tmp_path / ".env"
    env_file.write_text(
        "JARVIS_WHISPER_MODEL=base\n"
        "JARVIS_RMS_THRESHOLD=0.025\n"
        "JARVIS_SILENCE_DURATION=not_a_float\n",
        encoding="utf-8",
    )

    settings = Settings.from_env(env_file=env_file)
    assert settings.whisper_model == "base"
    assert settings.rms_threshold == 0.025
    assert settings.silence_duration_sec == 1.2
