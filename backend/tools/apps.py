"""Allowlisted application launcher and YouTube search opener."""

from __future__ import annotations

import logging
import os
from pathlib import Path
import shutil
import subprocess
from urllib.parse import quote_plus
import webbrowser

from config import ALLOWED_APPS
from tools.registry import tool

logger = logging.getLogger(__name__)


def _resolve_command(cmd: list[str]) -> list[str]:
    """Resolve an allowlisted command executable safely without shell=True."""
    exe = cmd[0]
    found = shutil.which(exe)
    if found:
        return [found, *cmd[1:]]

    if exe.lower() == "chrome.exe":
        candidates = [
            Path(os.environ.get("PROGRAMFILES", "")) / "Google/Chrome/Application/chrome.exe",
            Path(os.environ.get("PROGRAMFILES(X86)", "")) / "Google/Chrome/Application/chrome.exe",
            Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Chrome/Application/chrome.exe",
        ]
        for candidate in candidates:
            if candidate.is_file():
                return [str(candidate), *cmd[1:]]

    if exe.lower() == "code":
        local_code = (
            Path(os.environ.get("LOCALAPPDATA", ""))
            / "Programs/Microsoft VS Code/Code.exe"
        )
        if local_code.is_file():
            return [str(local_code), *cmd[1:]]

    return list(cmd)


@tool(
    name="open_app",
    description="Open an allowlisted desktop application (notepad, calc, chrome, vscode).",
    params={
        "name": {
            "type": "string",
            "description": "Application name from allowlist: notepad, calc, chrome, or vscode.",
            "required": True,
            "enum": sorted(ALLOWED_APPS.keys()),
        }
    },
)
def open_app(name: str) -> str:
    """Launch an allowlisted application using subprocess with shell=False."""
    key = name.strip().lower()
    if key not in ALLOWED_APPS:
        allowed = ", ".join(sorted(ALLOWED_APPS))
        raise ValueError(f"App '{name}' is not allowlisted. Allowed apps: {allowed}.")

    cmd = _resolve_command(ALLOWED_APPS[key])
    logger.info("Launching allowlisted app '%s' via %s", key, cmd[0])
    subprocess.Popen(cmd, shell=False)
    return f"Opened {key}."


@tool(
    name="play_youtube",
    description="Open a YouTube search results page for a query in the default browser.",
    params={
        "query": {
            "type": "string",
            "description": "Song, video, or topic to search on YouTube.",
            "required": True,
        }
    },
)
def play_youtube(query: str) -> str:
    """Open a YouTube search URL in the default web browser."""
    cleaned = query.strip()
    if not cleaned:
        raise ValueError("YouTube query cannot be empty.")

    url = f"https://www.youtube.com/results?search_query={quote_plus(cleaned)}"
    logger.info("Opening YouTube search URL: %s", url)
    webbrowser.open(url)
    return f"Opened YouTube search for '{cleaned}'."
