import { synthesizeSpeech } from "../api/client";

const TAMIL_CHAR_RE = /[\u0B80-\u0BFF]/;

let activeAudio = null;
let activeObjectUrl = null;
let activeController = null;
let playbackSeq = 0;

/**
 * Return "ta-IN" if text contains Tamil characters (U+0B80..U+0BFF), else "en-IN".
 */
export function detectSpeechLang(text) {
  return TAMIL_CHAR_RE.test(String(text || "")) ? "ta-IN" : "en-IN";
}

function revokeActiveAudio() {
  if (activeAudio) {
    activeAudio.pause?.();
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL?.(activeObjectUrl);
    activeObjectUrl = null;
  }
}

/**
 * Cancel any in-flight TTS request, active MP3 playback, or SpeechSynthesis utterance.
 */
export function stopSpeech() {
  playbackSeq += 1;
  if (activeController) {
    activeController.abort();
    activeController = null;
  }
  revokeActiveAudio();
  if (typeof window !== "undefined") {
    window.speechSynthesis?.cancel?.();
  }
}

function speakWithSynthesis(content) {
  if (
    typeof window === "undefined" ||
    typeof window.speechSynthesis?.speak !== "function" ||
    typeof SpeechSynthesisUtterance !== "function"
  ) {
    return false;
  }
  window.speechSynthesis.cancel?.();
  const utterance = new SpeechSynthesisUtterance(content);
  utterance.lang = detectSpeechLang(content);
  window.speechSynthesis.speak(utterance);
  return true;
}

/**
 * Synthesize speech via POST /api/tts and play returned MP3 via Audio + Object URL,
 * revoking the URL after playback. Falls back to window.speechSynthesis if /api/tts fails.
 */
export async function speakText(text, { onLoadingChange } = {}) {
  const content = typeof text === "string" ? text.trim() : "";
  if (!content || typeof window === "undefined") {
    return false;
  }

  stopSpeech();
  const seq = playbackSeq;
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  activeController = controller;

  onLoadingChange?.(true);
  let blob;
  try {
    blob = await synthesizeSpeech(content, { signal: controller?.signal });
  } catch (err) {
    if (err?.name === "AbortError" || seq !== playbackSeq) {
      return false;
    }
    return speakWithSynthesis(content);
  } finally {
    onLoadingChange?.(false);
    if (activeController === controller) {
      activeController = null;
    }
  }

  if (seq !== playbackSeq) {
    return false;
  }

  if (typeof Audio !== "function" || typeof URL.createObjectURL !== "function") {
    return false;
  }

  const objectUrl = URL.createObjectURL(blob);
  const audio = new Audio(objectUrl);
  activeObjectUrl = objectUrl;
  activeAudio = audio;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) {
      return;
    }
    cleaned = true;
    URL.revokeObjectURL?.(objectUrl);
    if (activeObjectUrl === objectUrl) {
      activeObjectUrl = null;
    }
    if (activeAudio === audio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio = null;
    }
  };

  audio.onended = cleanup;
  audio.onerror = cleanup;

  try {
    await audio.play();
    return true;
  } catch {
    cleanup();
    return false;
  }
}
