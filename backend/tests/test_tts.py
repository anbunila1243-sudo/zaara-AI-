"""Tests for Tamil/English TTS voice selection, MP3 decoding, and playback."""

from __future__ import annotations

import array
from dataclasses import dataclass
from unittest.mock import MagicMock

import numpy as np
import pytest

from voice import tts


@dataclass
class _FakeDecodedAudio:
    samples: array.array
    sample_rate: int


def _step_coro(coro):
    """Drive a non-blocking coroutine to completion without spawning sockets."""
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


def test_contains_tamil_and_voice_selection() -> None:
    """Tamil script selects ta-IN-PallaviNeural; English selects en-US-AriaNeural."""
    assert tts.contains_tamil("வணக்கம்") is True
    assert tts.contains_tamil("Hello வணக்கம்") is True
    assert tts.contains_tamil("Hello Jarvis 123!") is False

    assert tts.select_voice("Hello Jarvis") == "en-US-AriaNeural"
    assert tts.select_voice("நீங்கள் சொன்னது: test") == "ta-IN-PallaviNeural"


def test_synthesize_mp3_bytes_collects_audio_chunks(monkeypatch) -> None:
    """synthesize_mp3_bytes extracts audio frames from edge_tts stream."""

    class _FakeCommunicate:
        def __init__(self, text: str, voice: str) -> None:
            self.text = text
            self.voice = voice

        async def stream(self):
            yield {"type": "WordBoundary", "data": b"ignore"}
            yield {"type": "audio", "data": b"MP3-1"}
            yield {"type": "audio", "data": b"MP3-2"}

    monkeypatch.setattr(tts.edge_tts, "Communicate", _FakeCommunicate)
    result = _step_coro(tts.synthesize_mp3_bytes("Hello", "en-US-AriaNeural"))
    assert result == b"MP3-1MP3-2"


def test_decode_mp3_to_pcm_and_empty_error(monkeypatch) -> None:
    """decode_mp3_to_pcm converts miniaudio output into float32 numpy samples."""
    fake_decoded = _FakeDecodedAudio(
        samples=array.array("f", [0.1, -0.2, 0.3]),
        sample_rate=24000,
    )
    monkeypatch.setattr(tts.miniaudio, "decode", MagicMock(return_value=fake_decoded))

    samples, rate = tts.decode_mp3_to_pcm(b"fake-mp3-bytes")
    assert rate == 24000
    assert samples.dtype == np.float32
    assert np.allclose(samples, [0.1, -0.2, 0.3])

    with pytest.raises(ValueError, match="empty MP3"):
        tts.decode_mp3_to_pcm(b"")


def test_text_to_speech_speak_uses_correct_voice(monkeypatch) -> None:
    """TextToSpeech.speak synthesizes, decodes, and plays audio with selected voice."""
    captured: list[tuple[str, str]] = []

    def fake_synth(text: str, voice: str) -> bytes:
        captured.append((text, voice))
        return b"mp3-data"

    monkeypatch.setattr(
        tts,
        "decode_mp3_to_pcm",
        lambda _b: (np.array([0.2, -0.2], dtype=np.float32), 24000),
    )
    play_mock = MagicMock(return_value=True)
    monkeypatch.setattr(tts, "play_pcm", play_mock)

    engine = tts.TextToSpeech(synthesizer=fake_synth)
    voice_ta = engine.speak("வணக்கம்")
    assert voice_ta == "ta-IN-PallaviNeural"
    assert captured[-1] == ("வணக்கம்", "ta-IN-PallaviNeural")
    assert play_mock.call_count == 1

    voice_en = engine.speak("Good morning")
    assert voice_en == "en-US-AriaNeural"
    assert captured[-1] == ("Good morning", "en-US-AriaNeural")
    assert play_mock.call_count == 2
