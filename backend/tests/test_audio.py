"""Tests for audio RMS calculation, VAD chunk collection, and playback."""

from __future__ import annotations

import threading
from unittest.mock import MagicMock

import numpy as np

from voice import audio


def _chunk(amplitude: float, frames: int = 1600) -> np.ndarray:
    """Generate a constant-amplitude audio chunk (100 ms at 16 kHz by default)."""
    return np.full(frames, amplitude, dtype=np.float32)


def test_calculate_rms() -> None:
    """RMS equals constant amplitude and handles empty arrays."""
    assert audio.calculate_rms(np.empty(0, dtype=np.float32)) == 0.0
    assert abs(audio.calculate_rms(_chunk(0.25)) - 0.25) < 1e-6


def test_collect_speech_captures_preroll_and_stops_on_silence() -> None:
    """Speech detection includes pre-roll frames and stops after trailing silence."""
    chunks = [
        _chunk(0.001),  # pre-roll 1
        _chunk(0.002),  # pre-roll 2
        _chunk(0.050),  # speech 1
        _chunk(0.050),  # speech 2
        _chunk(0.001),  # silence 1 (0.1s)
        _chunk(0.001),  # silence 2 (0.2s)
        _chunk(0.001),  # silence 3 (0.3s -> triggers stop)
        _chunk(0.050),  # should not be reached
    ]
    result = audio.collect_speech_from_chunks(
        chunks,
        sample_rate=16000,
        chunk_duration_sec=0.1,
        rms_threshold=0.02,
        silence_duration_sec=0.3,
        speech_start_timeout_sec=2.0,
        max_record_seconds=10.0,
        pre_roll_seconds=0.2,
    )
    # 2 pre-roll + 2 speech + 3 silence = 7 chunks = 11200 frames
    assert result.shape == (7 * 1600,)
    assert result.dtype == np.float32


def test_collect_speech_times_out_when_silent() -> None:
    """Returns empty array if no chunk exceeds RMS threshold before timeout."""
    chunks = [_chunk(0.001) for _ in range(10)]
    result = audio.collect_speech_from_chunks(
        chunks,
        sample_rate=16000,
        chunk_duration_sec=0.1,
        rms_threshold=0.02,
        speech_start_timeout_sec=0.5,
    )
    assert result.size == 0


def test_collect_speech_respects_max_duration() -> None:
    """Recording stops when max_record_seconds is reached during continuous speech."""
    chunks = [_chunk(0.05) for _ in range(20)]
    result = audio.collect_speech_from_chunks(
        chunks,
        sample_rate=16000,
        chunk_duration_sec=0.1,
        rms_threshold=0.02,
        silence_duration_sec=1.0,
        max_record_seconds=0.5,
        pre_roll_seconds=0.1,
    )
    assert result.shape == (5 * 1600,)


def test_play_pcm_completes_and_supports_barge_in(monkeypatch) -> None:
    """play_pcm writes audio blocks and aborts early if stop_event is set."""
    mock_stream = MagicMock()
    mock_stream.__enter__.return_value = mock_stream
    mock_stream.__exit__.return_value = False
    monkeypatch.setattr(audio.sd, "OutputStream", MagicMock(return_value=mock_stream))

    samples = np.ones(5000, dtype=np.float32)
    assert audio.play_pcm(samples, 16000, block_size=2048) is True
    assert mock_stream.write.call_count == 3

    stop_event = threading.Event()
    stop_event.set()
    mock_stream.write.reset_mock()
    assert audio.play_pcm(samples, 16000, stop_event=stop_event, block_size=2048) is False
    assert mock_stream.write.call_count == 0
