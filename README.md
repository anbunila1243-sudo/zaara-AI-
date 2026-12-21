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

## Public deployment

When hosting Zaara publicly (for example, Render or Railway for `backend/` plus Vercel/Netlify for `frontend/`), enable public security mode with `ZAARA_PUBLIC=1`.

### Required environment variables

Backend (`backend/`):
- `ZAARA_PUBLIC=1` — enables public security checks and disables desktop-only features. The server refuses to start if required secrets are missing.
- `GROQ_API_KEY` — Groq API key (read from environment only; never commit `.env`).
- `ZAARA_ACCESS_TOKEN` — shared secret token required on all `/api/*` requests (`Authorization: Bearer <token>`) and `/ws?token=<token>` connections.
- `ZAARA_CORS_ORIGINS` — comma-separated list of allowed frontend origins (for example `https://your-app.vercel.app`). Defaults to empty; wildcards (`*`) are ignored.

Frontend (`frontend/`):
- `VITE_API_BASE` — public HTTPS URL of the backend service (for example `https://zaara-api.onrender.com`).
- `VITE_ACCESS_TOKEN` — matches `ZAARA_ACCESS_TOKEN` on the backend.

> **Security warning:** Any `VITE_*` variable is compiled into the client JavaScript bundle and is visible in DevTools to anyone who opens the site. `VITE_ACCESS_TOKEN` acts only as a basic access gate to deter casual/bot hits, **not** true user-level security.

### What is disabled in public mode (`ZAARA_PUBLIC=1`)

- `POST /api/open-app` and `POST /api/open-url` return HTTP `403` (`{"error": "not available on public server"}`).
- Desktop-only tools (`open_app`, `play_youtube`, and desktop-notification `set_reminder`) are removed from LLM tool schemas and blocked if dispatched.
- `GET /api/system` disables `psutil` host telemetry and returns `null` metrics with a `note`.
- Local microphone capture and speaker playback (`backend/voice/*`) are not used by the public web server.
- `/health` remains public (`{"status": "ok"}`), while `/api/tts` and `/ws` chat turns are rate-limited to 30 requests/minute per client IP.

