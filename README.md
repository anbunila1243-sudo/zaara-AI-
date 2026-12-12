# Jarvis — Local Bilingual Voice Assistant (Tamil + English)

Zero-budget local voice assistant built in Python 3.15 with a React web dashboard.

## Current Status: Phase 1 (CLI Voice Echo Loop)

Implemented in Phase 1:
- Microphone capture via `sounddevice` with RMS energy threshold VAD and pre-roll buffer (`backend/voice/audio.py`).
- Speech-to-text via `faster-whisper` (`small` default, automatic fallback to `base` on memory/load failure) with automatic Tamil + English language detection (`backend/voice/stt.py`).
- Text-to-speech via `edge-tts` (`ta-IN-PallaviNeural` when the reply contains Tamil script, `en-US-AriaNeural` otherwise), decoded from MP3 to PCM via `miniaudio` and played via `sounddevice` (`backend/voice/tts.py`).
- Interactive CLI echo loop (`backend/main.py`): press **Enter** to record until silence, hear the echo reply, and say or type `exit` / `bye` to quit.

## Setup (Windows 11, Python 3.15)

1. Create and activate the virtual environment:
   ```powershell
   cd jarvis\backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

2. Install dependencies:
   ```powershell
   pip install -r requirements.txt
   pip install --no-deps faster-whisper==1.2.1
   ```
   > **Python 3.15 note:** `faster-whisper` declares `onnxruntime` (used only when `vad_filter=True` for Silero VAD), which does not yet publish Python 3.15 (`cp315`) wheels on PyPI. Phase 1 uses RMS VAD (`vad_filter=False`), so installing `faster-whisper` with `--no-deps` after `requirements.txt` works cleanly on Python 3.15.

3. Configure environment variables (optional):
   ```powershell
   copy .env.example .env
   ```
   Adjust `JARVIS_WHISPER_MODEL=base` if your laptop has very tight RAM, or tune `JARVIS_RMS_THRESHOLD` for your microphone.

## Run Phase 1 (CLI Voice Loop)

```powershell
cd jarvis\backend
.\.venv\Scripts\python.exe main.py
```

Optional CLI flags:
- `--model base` — override Whisper model size
- `--rms-threshold 0.02` — adjust mic speech threshold
- `--silence-duration 1.0` — adjust trailing silence before stopping capture

## Run Tests

```powershell
cd jarvis\backend
.\.venv\Scripts\pytest.exe -v
```
