"""Tests for Phase 1 CLI voice echo loop."""

from __future__ import annotations

import numpy as np

from config import Settings
from main import build_echo_reply, is_exit_command, run_voice_loop
from voice.stt import TranscriptionResult


class _FakeSTT:
    def __init__(self, results: list[TranscriptionResult]) -> None:
        self._results = iter(results)

    def transcribe(self, audio: np.ndarray, sample_rate: int = 16000) -> TranscriptionResult:
        return next(self._results)


class _FakeTTS:
    def __init__(self) -> None:
        self.spoken: list[str] = []

    def speak(self, text: str) -> str:
        self.spoken.append(text)
        return "en-US-AriaNeural"


def test_is_exit_command() -> None:
    """Recognizes 'exit' and 'bye' ignoring case and punctuation."""
    assert is_exit_command("exit") is True
    assert is_exit_command("Bye.") is True
    assert is_exit_command("  BYE! ") is True
    assert is_exit_command("hello bye") is False


def test_build_echo_reply() -> None:
    """Echo reply uses Tamil prefix for Tamil transcripts and English otherwise."""
    assert build_echo_reply("Hello", "en") == "You said: Hello"
    assert build_echo_reply("வணக்கம்", "ta") == "நீங்கள் சொன்னது: வணக்கம்"


def test_run_voice_loop_echoes_and_exits_on_bye() -> None:
    """Runs two voice turns (EN + TA) then exits when user says 'Bye.'."""
    prompts = iter(["", "", ""])
    outputs: list[str] = []
    fake_stt = _FakeSTT(
        [
            TranscriptionResult("Hello Jarvis", "en", 0.99),
            TranscriptionResult("வணக்கம்", "ta", 0.95),
            TranscriptionResult("Bye.", "en", 0.99),
        ]
    )
    fake_tts = _FakeTTS()

    code = run_voice_loop(
        Settings(),
        stt=fake_stt,  # type: ignore[arg-type]
        tts=fake_tts,  # type: ignore[arg-type]
        recorder=lambda **_: np.ones(1600, dtype=np.float32),
        input_fn=lambda _: next(prompts),
        output_fn=outputs.append,
    )

    assert code == 0
    assert fake_tts.spoken == [
        "You said: Hello Jarvis",
        "நீங்கள் சொன்னது: வணக்கம்",
        "Goodbye!",
    ]
