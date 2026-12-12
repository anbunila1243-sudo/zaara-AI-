"""CLI entry point for Jarvis (Phase 1 voice echo loop)."""

from __future__ import annotations

import argparse
from collections.abc import Callable, Sequence
import logging
import re
import sys
from pathlib import Path

# Ensure backend/ imports resolve regardless of working directory.
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from config import Settings  # noqa: E402
from voice.audio import record_until_silence  # noqa: E402
from voice.stt import SpeechToText  # noqa: E402
from voice.tts import TextToSpeech, contains_tamil  # noqa: E402

logger = logging.getLogger(__name__)


def build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser for Jarvis."""
    parser = argparse.ArgumentParser(description="Jarvis local voice assistant")
    parser.add_argument(
        "--model",
        type=str,
        default=None,
        help="Whisper model size (default from config: small).",
    )
    parser.add_argument(
        "--fallback-model",
        type=str,
        default=None,
        help="Fallback Whisper model size if primary fails (default: base).",
    )
    parser.add_argument(
        "--rms-threshold",
        type=float,
        default=None,
        help="RMS energy threshold for silence VAD.",
    )
    parser.add_argument(
        "--silence-duration",
        type=float,
        default=None,
        help="Seconds of trailing silence before stopping capture.",
    )
    return parser


def is_exit_command(text: str, exit_phrases: tuple[str, ...] = ("exit", "bye")) -> bool:
    """Return True when the spoken or typed text is an exit command."""
    normalized = re.sub(r"[^\w\s]", "", text.lower()).strip()
    return normalized in exit_phrases


def build_echo_reply(transcript: str, detected_language: str) -> str:
    """Build the Phase 1 placeholder echo reply in Tamil or English."""
    if contains_tamil(transcript) or detected_language == "ta":
        return f"நீங்கள் சொன்னது: {transcript}"
    return f"You said: {transcript}"


def run_voice_loop(
    settings: Settings,
    *,
    stt: SpeechToText | None = None,
    tts: TextToSpeech | None = None,
    recorder: Callable[..., object] = record_until_silence,
    input_fn: Callable[[str], str] = input,
    output_fn: Callable[[str], None] = print,
) -> int:
    """Run the Phase 1 interactive voice loop until the user says exit/bye."""
    stt_engine = stt or SpeechToText(
        model_size=settings.whisper_model,
        fallback_model_size=settings.whisper_fallback_model,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )
    tts_engine = tts or TextToSpeech(
        voice_en=settings.tts_voice_en,
        voice_ta=settings.tts_voice_ta,
    )

    output_fn("Jarvis Phase 1 (Voice Echo Loop) ready.")
    output_fn(
        f"Whisper model: {settings.whisper_model} "
        f"(fallback: {settings.whisper_fallback_model})"
    )
    output_fn("Press Enter to start a turn, or say/type 'exit' or 'bye' to quit.")

    while True:
        try:
            prompt_text = input_fn("\n[Press Enter to speak | type 'exit'/'bye' to quit]: ")
        except EOFError:
            logger.info("EOF received; exiting voice loop.")
            break

        if is_exit_command(prompt_text, settings.exit_phrases):
            output_fn("Goodbye!")
            break

        output_fn("Listening...")
        audio = recorder(
            sample_rate=settings.sample_rate,
            channels=settings.channels,
            chunk_duration_sec=settings.chunk_duration_sec,
            rms_threshold=settings.rms_threshold,
            silence_duration_sec=settings.silence_duration_sec,
            speech_start_timeout_sec=settings.speech_start_timeout_sec,
            max_record_seconds=settings.max_record_seconds,
            pre_roll_seconds=settings.pre_roll_seconds,
        )

        if audio.size == 0:
            output_fn("No speech detected. Try again.")
            continue

        output_fn("Transcribing...")
        result = stt_engine.transcribe(audio, sample_rate=settings.sample_rate)
        transcript = result.text.strip()
        if not transcript:
            output_fn("Could not transcribe speech. Try again.")
            continue

        output_fn(f"You ({result.language}): {transcript}")

        if is_exit_command(transcript, settings.exit_phrases):
            farewell = "Goodbye!"
            output_fn(f"Jarvis: {farewell}")
            tts_engine.speak(farewell)
            break

        reply = build_echo_reply(transcript, result.language)
        output_fn(f"Jarvis: {reply}")
        tts_engine.speak(reply)

    return 0


def configure_logging(level: str) -> None:
    """Configure root logging formatting."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )


def main(argv: Sequence[str] | None = None) -> int:
    """Parse CLI flags and start Jarvis."""
    args = build_parser().parse_args(argv)
    base = Settings.from_env()
    settings = Settings(
        whisper_model=args.model or base.whisper_model,
        whisper_fallback_model=args.fallback_model or base.whisper_fallback_model,
        whisper_device=base.whisper_device,
        whisper_compute_type=base.whisper_compute_type,
        sample_rate=base.sample_rate,
        channels=base.channels,
        chunk_duration_sec=base.chunk_duration_sec,
        rms_threshold=(
            args.rms_threshold if args.rms_threshold is not None else base.rms_threshold
        ),
        silence_duration_sec=(
            args.silence_duration
            if args.silence_duration is not None
            else base.silence_duration_sec
        ),
        speech_start_timeout_sec=base.speech_start_timeout_sec,
        max_record_seconds=base.max_record_seconds,
        pre_roll_seconds=base.pre_roll_seconds,
        tts_voice_en=base.tts_voice_en,
        tts_voice_ta=base.tts_voice_ta,
        exit_phrases=base.exit_phrases,
        data_dir=base.data_dir,
        log_level=base.log_level,
    )
    configure_logging(settings.log_level)
    return run_voice_loop(settings)


if __name__ == "__main__":
    raise SystemExit(main())
