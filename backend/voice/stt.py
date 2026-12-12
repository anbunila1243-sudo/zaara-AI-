"""Speech-to-text wrapper around faster-whisper with Tamil and English auto-detect."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
import logging
from typing import Any

import numpy as np
from faster_whisper import WhisperModel

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class TranscriptionResult:
    """Result returned by speech-to-text transcription."""

    text: str
    language: str
    language_probability: float


def _default_model_factory(
    model_size: str,
    device: str,
    compute_type: str,
) -> WhisperModel:
    """Create a faster-whisper WhisperModel instance."""
    return WhisperModel(model_size, device=device, compute_type=compute_type)


class SpeechToText:
    """Transcribes 16 kHz mono audio using faster-whisper with model fallback."""

    def __init__(
        self,
        model_size: str = "small",
        fallback_model_size: str = "base",
        device: str = "cpu",
        compute_type: str = "int8",
        model_factory: Callable[[str, str, str], Any] | None = None,
    ) -> None:
        self.model_size = model_size
        self.fallback_model_size = fallback_model_size
        self.device = device
        self.compute_type = compute_type
        self._model_factory = model_factory or _default_model_factory
        self._model: Any = None
        self.active_model_size: str | None = None

    def load_model(self) -> Any:
        """Load the configured Whisper model, falling back if RAM or load fails."""
        if self._model is not None:
            return self._model

        try:
            logger.info(
                "Loading Whisper model '%s' (device=%s, compute_type=%s)",
                self.model_size,
                self.device,
                self.compute_type,
            )
            self._model = self._model_factory(
                self.model_size,
                self.device,
                self.compute_type,
            )
            self.active_model_size = self.model_size
            return self._model
        except (MemoryError, RuntimeError, OSError, ValueError) as exc:
            if not self.fallback_model_size or self.fallback_model_size == self.model_size:
                raise
            logger.warning(
                "Failed to load Whisper model '%s' (%s); falling back to '%s'.",
                self.model_size,
                exc,
                self.fallback_model_size,
            )
            self._model = self._model_factory(
                self.fallback_model_size,
                self.device,
                self.compute_type,
            )
            self.active_model_size = self.fallback_model_size
            return self._model

    def transcribe(
        self,
        audio: np.ndarray,
        sample_rate: int = 16000,
    ) -> TranscriptionResult:
        """Transcribe audio with automatic language detection (Tamil + English)."""
        if audio.size == 0:
            return TranscriptionResult(text="", language="en", language_probability=0.0)

        if sample_rate != 16000:
            raise ValueError(f"Expected 16000 Hz audio for Whisper, got {sample_rate} Hz.")

        audio_f32 = np.asarray(audio, dtype=np.float32).reshape(-1)
        model = self.load_model()

        # vad_filter=False keeps transcription independent of onnxruntime on Python 3.15
        # while RMS VAD (Phase 1) already trims silence before STT.
        segments, info = model.transcribe(
            audio_f32,
            language=None,
            vad_filter=False,
        )
        text = " ".join(segment.text.strip() for segment in segments if segment.text.strip())
        language = getattr(info, "language", "en") or "en"
        probability = float(getattr(info, "language_probability", 0.0) or 0.0)
        logger.info(
            "Transcribed %d chars (language=%s, prob=%.2f)",
            len(text),
            language,
            probability,
        )
        return TranscriptionResult(
            text=text,
            language=language,
            language_probability=probability,
        )
