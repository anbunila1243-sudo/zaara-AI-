"""Audio capture and playback utilities using sounddevice."""

from __future__ import annotations

from collections import deque
from collections.abc import Iterable
import logging
import threading
from typing import Any

import numpy as np
import sounddevice as sd

logger = logging.getLogger(__name__)


def calculate_rms(samples: np.ndarray) -> float:
    """Compute the root-mean-square energy of an audio buffer."""
    if samples.size == 0:
        return 0.0
    float_samples = samples.astype(np.float32, copy=False)
    return float(np.sqrt(np.mean(np.square(float_samples))))


def list_audio_devices() -> list[dict[str, Any]]:
    """Return available audio input/output devices reported by sounddevice."""
    devices = sd.query_devices()
    return [dict(device) for device in devices]


def collect_speech_from_chunks(
    chunks: Iterable[np.ndarray],
    *,
    sample_rate: int = 16000,
    chunk_duration_sec: float = 0.1,
    rms_threshold: float = 0.015,
    silence_duration_sec: float = 1.2,
    speech_start_timeout_sec: float = 8.0,
    max_record_seconds: float = 30.0,
    pre_roll_seconds: float = 0.4,
    stop_event: threading.Event | None = None,
) -> np.ndarray:
    """Collect a single utterance from a stream of audio chunks using RMS VAD."""
    pre_roll_count = max(1, int(round(pre_roll_seconds / chunk_duration_sec)))
    pre_roll: deque[np.ndarray] = deque(maxlen=pre_roll_count)
    recorded: list[np.ndarray] = []

    speech_started = False
    wait_elapsed = 0.0
    silence_elapsed = 0.0
    speech_elapsed = 0.0

    for raw_chunk in chunks:
        if stop_event is not None and stop_event.is_set():
            logger.info("Recording aborted via stop_event.")
            break

        chunk = np.asarray(raw_chunk, dtype=np.float32).reshape(-1)
        if chunk.size == 0:
            continue

        chunk_sec = chunk.size / float(sample_rate)
        rms = calculate_rms(chunk)

        if not speech_started:
            wait_elapsed += chunk_sec
            if rms >= rms_threshold:
                speech_started = True
                recorded.extend(pre_roll)
                recorded.append(chunk)
                speech_elapsed = sum(item.size for item in recorded) / float(sample_rate)
                silence_elapsed = 0.0
                logger.debug("Speech detected (rms=%.4f >= %.4f)", rms, rms_threshold)
            else:
                pre_roll.append(chunk)
                if wait_elapsed >= speech_start_timeout_sec:
                    logger.info("Timed out waiting for speech after %.1fs.", wait_elapsed)
                    break
        else:
            recorded.append(chunk)
            speech_elapsed += chunk_sec
            if rms < rms_threshold:
                silence_elapsed += chunk_sec
            else:
                silence_elapsed = 0.0

            if silence_elapsed >= silence_duration_sec:
                logger.debug(
                    "Silence threshold reached (%.2fs >= %.2fs); stopping capture.",
                    silence_elapsed,
                    silence_duration_sec,
                )
                break
            if speech_elapsed >= max_record_seconds:
                logger.info("Max recording length (%.1fs) reached.", max_record_seconds)
                break

    if not speech_started or not recorded:
        return np.empty(0, dtype=np.float32)

    return np.concatenate(recorded).astype(np.float32, copy=False)


def record_until_silence(
    *,
    sample_rate: int = 16000,
    channels: int = 1,
    chunk_duration_sec: float = 0.1,
    rms_threshold: float = 0.015,
    silence_duration_sec: float = 1.2,
    speech_start_timeout_sec: float = 8.0,
    max_record_seconds: float = 30.0,
    pre_roll_seconds: float = 0.4,
    stop_event: threading.Event | None = None,
) -> np.ndarray:
    """Record microphone audio until trailing silence after speech is detected."""
    blocksize = max(1, int(round(sample_rate * chunk_duration_sec)))
    logger.info(
        "Opening microphone stream (rate=%d, rms_threshold=%.4f, silence=%.2fs)",
        sample_rate,
        rms_threshold,
        silence_duration_sec,
    )

    def _chunk_generator() -> Iterable[np.ndarray]:
        with sd.InputStream(
            samplerate=sample_rate,
            channels=channels,
            dtype="float32",
            blocksize=blocksize,
        ) as stream:
            while True:
                if stop_event is not None and stop_event.is_set():
                    break
                frames, overflowed = stream.read(blocksize)
                if overflowed:
                    logger.warning("Audio input buffer overflowed.")
                if channels > 1:
                    yield np.mean(frames, axis=1, dtype=np.float32)
                else:
                    yield frames[:, 0].copy()

    return collect_speech_from_chunks(
        _chunk_generator(),
        sample_rate=sample_rate,
        chunk_duration_sec=chunk_duration_sec,
        rms_threshold=rms_threshold,
        silence_duration_sec=silence_duration_sec,
        speech_start_timeout_sec=speech_start_timeout_sec,
        max_record_seconds=max_record_seconds,
        pre_roll_seconds=pre_roll_seconds,
        stop_event=stop_event,
    )


def play_pcm(
    samples: np.ndarray,
    sample_rate: int,
    *,
    stop_event: threading.Event | None = None,
    block_size: int = 2048,
) -> bool:
    """Play float32 PCM samples via sounddevice. Returns False if interrupted."""
    if samples.size == 0:
        return True

    audio = np.asarray(samples, dtype=np.float32)
    if audio.ndim == 1:
        channels = 1
        audio_2d = audio[:, np.newaxis]
    else:
        channels = audio.shape[1]
        audio_2d = audio

    with sd.OutputStream(
        samplerate=sample_rate,
        channels=channels,
        dtype="float32",
        blocksize=block_size,
    ) as stream:
        for start in range(0, len(audio_2d), block_size):
            if stop_event is not None and stop_event.is_set():
                logger.info("Playback interrupted via stop_event.")
                return False
            stream.write(audio_2d[start : start + block_size])

    return True
