"""Tests for faster-whisper STT wrapper."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pytest

from voice.stt import SpeechToText


@dataclass
class _FakeSegment:
    text: str


@dataclass
class _FakeInfo:
    language: str
    language_probability: float


class _FakeWhisperModel:
    def __init__(self, text: str, language: str, prob: float) -> None:
        self._text = text
        self._language = language
        self._prob = prob
        self.calls: list[dict[str, object]] = []

    def transcribe(self, audio: np.ndarray, **kwargs: object):
        self.calls.append({"size": audio.size, **kwargs})
        return [_FakeSegment(self._text)], _FakeInfo(self._language, self._prob)


def test_stt_falls_back_to_base_on_memory_error() -> None:
    """If loading 'small' raises MemoryError, STT falls back to 'base'."""
    loaded: list[str] = []
    fake_model = _FakeWhisperModel("Hello Jarvis", "en", 0.98)

    def factory(model_size: str, device: str, compute_type: str):
        loaded.append(model_size)
        if model_size == "small":
            raise MemoryError("Insufficient RAM for small model")
        return fake_model

    stt = SpeechToText(model_size="small", fallback_model_size="base", model_factory=factory)
    result = stt.transcribe(np.ones(1600, dtype=np.float32), sample_rate=16000)

    assert loaded == ["small", "base"]
    assert stt.active_model_size == "base"
    assert result.text == "Hello Jarvis"
    assert result.language == "en"
    assert fake_model.calls[0]["language"] is None
    assert fake_model.calls[0]["vad_filter"] is False


def test_stt_handles_tamil_and_empty_audio() -> None:
    """STT returns Tamil transcripts and short-circuits empty audio."""
    fake_model = _FakeWhisperModel("வணக்கம் ஜார்விஸ்", "ta", 0.94)
    stt = SpeechToText(model_factory=lambda *_: fake_model)

    empty_res = stt.transcribe(np.empty(0, dtype=np.float32))
    assert empty_res.text == ""
    assert len(fake_model.calls) == 0

    tamil_res = stt.transcribe(np.ones(1600, dtype=np.float32))
    assert tamil_res.text == "வணக்கம் ஜார்விஸ்"
    assert tamil_res.language == "ta"


def test_stt_rejects_non_16khz_audio() -> None:
    """STT validates 16 kHz sample rate requirement."""
    stt = SpeechToText(model_factory=lambda *_: _FakeWhisperModel("hi", "en", 1.0))
    with pytest.raises(ValueError, match="16000 Hz"):
        stt.transcribe(np.ones(800, dtype=np.float32), sample_rate=8000)
