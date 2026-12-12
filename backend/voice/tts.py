"""Text-to-speech synthesis using edge-tts, miniaudio, and sounddevice."""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Coroutine
import logging
import threading
from typing import Any, TypeVar

import edge_tts
import miniaudio
import numpy as np

from voice.audio import play_pcm

logger = logging.getLogger(__name__)

_T = TypeVar("_T")

DEFAULT_VOICE_EN = "en-US-AriaNeural"
DEFAULT_VOICE_TA = "ta-IN-PallaviNeural"


def contains_tamil(text: str) -> bool:
    """Return True if the text contains any Tamil Unicode characters (U+0B80..U+0BFF)."""
    return any("\u0B80" <= ch <= "\u0BFF" for ch in text)


def select_voice(
    text: str,
    voice_en: str = DEFAULT_VOICE_EN,
    voice_ta: str = DEFAULT_VOICE_TA,
) -> str:
    """Select Tamil or English neural voice based on script in the reply."""
    return voice_ta if contains_tamil(text) else voice_en


async def synthesize_mp3_bytes(text: str, voice: str) -> bytes:
    """Synthesize speech to MP3 bytes via edge-tts."""
    communicate = edge_tts.Communicate(text, voice)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            data = chunk.get("data")
            if isinstance(data, (bytes, bytearray)):
                chunks.append(bytes(data))
    mp3_bytes = b"".join(chunks)
    if not mp3_bytes:
        raise RuntimeError(f"edge-tts returned no audio bytes for voice '{voice}'.")
    return mp3_bytes


def _run_coro_sync(coro: Coroutine[Any, Any, _T]) -> _T:
    """Execute an async coroutine safely from synchronous code."""
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)

    result_box: dict[str, _T] = {}
    error_box: dict[str, BaseException] = {}

    def _runner() -> None:
        try:
            result_box["value"] = asyncio.run(coro)
        except BaseException as exc:  # pragma: no cover - defensive thread bridge
            error_box["error"] = exc

    thread = threading.Thread(target=_runner, daemon=True)
    thread.start()
    thread.join()
    if "error" in error_box:
        raise error_box["error"]
    return result_box["value"]


def decode_mp3_to_pcm(mp3_bytes: bytes) -> tuple[np.ndarray, int]:
    """Decode MP3 bytes into mono float32 PCM samples and sample rate."""
    if not mp3_bytes:
        raise ValueError("Cannot decode empty MP3 payload.")
    decoded = miniaudio.decode(
        mp3_bytes,
        output_format=miniaudio.SampleFormat.FLOAT32,
        nchannels=1,
    )
    samples = np.asarray(decoded.samples, dtype=np.float32)
    return samples, int(decoded.sample_rate)


def synthesize_mp3_sync(text: str, voice: str) -> bytes:
    """Synchronous wrapper around `synthesize_mp3_bytes`."""
    return _run_coro_sync(synthesize_mp3_bytes(text, voice))


class TextToSpeech:
    """Speaks text replies using edge-tts + miniaudio + sounddevice."""

    def __init__(
        self,
        voice_en: str = DEFAULT_VOICE_EN,
        voice_ta: str = DEFAULT_VOICE_TA,
        synthesizer: Callable[[str, str], bytes] | None = None,
    ) -> None:
        self.voice_en = voice_en
        self.voice_ta = voice_ta
        self._synthesizer = synthesizer or synthesize_mp3_sync

    def synthesize_pcm(self, text: str) -> tuple[np.ndarray, int, str]:
        """Synthesize text into (pcm_float32, sample_rate, voice_used)."""
        voice = select_voice(text, voice_en=self.voice_en, voice_ta=self.voice_ta)
        logger.info("Synthesizing TTS with voice '%s' (%d chars)", voice, len(text))
        mp3_bytes = self._synthesizer(text, voice)
        samples, sample_rate = decode_mp3_to_pcm(mp3_bytes)
        return samples, sample_rate, voice

    def speak(
        self,
        text: str,
        *,
        stop_event: threading.Event | None = None,
    ) -> str:
        """Synthesize and play text audio. Returns the selected voice name."""
        cleaned = text.strip()
        if not cleaned:
            return self.voice_en
        samples, sample_rate, voice = self.synthesize_pcm(cleaned)
        play_pcm(samples, sample_rate, stop_event=stop_event)
        return voice
