import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiBase } from "../api/client";
import { detectSpeechLang, speakText, stopSpeech } from "./speechLang";

describe("detectSpeechLang", () => {
  it("returns ta-IN when text contains Tamil characters", () => {
    expect(detectSpeechLang("வணக்கம் நண்பா")).toBe("ta-IN");
    expect(detectSpeechLang("Chennai வானிலை நன்றாக உள்ளது")).toBe("ta-IN");
  });

  it("returns en-IN for English and non-Tamil text", () => {
    expect(detectSpeechLang("Hello, how can I help you today?")).toBe("en-IN");
    expect(detectSpeechLang("12345")).toBe("en-IN");
    expect(detectSpeechLang("")).toBe("en-IN");
  });
});

describe("speakText", () => {
  const originalSynth = window.speechSynthesis;
  const originalUtterance = globalThis.SpeechSynthesisUtterance;
  const originalFetch = globalThis.fetch;
  const originalAudio = globalThis.Audio;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    stopSpeech();
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: originalSynth,
    });
    globalThis.SpeechSynthesisUtterance = originalUtterance;
    globalThis.fetch = originalFetch;
    globalThis.Audio = originalAudio;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("plays returned /api/tts MP3 via Audio and revokes object URL after playback", async () => {
    const mp3Blob = new Blob(["fake-mp3"], { type: "audio/mpeg" });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(mp3Blob),
    });

    const play = vi.fn().mockResolvedValue(undefined);
    let createdAudio;
    globalThis.Audio = function MockAudio(src) {
      createdAudio = { src, play, pause: vi.fn(), onended: null, onerror: null };
      return createdAudio;
    };
    URL.createObjectURL = vi.fn(() => "blob:mock-tts-url");
    URL.revokeObjectURL = vi.fn();

    const speak = vi.fn();
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { cancel: vi.fn(), speak },
    });

    await expect(speakText("Hello Jarvis")).resolves.toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${getApiBase()}/tts`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ text: "Hello Jarvis" }),
      }),
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(mp3Blob);
    expect(createdAudio.src).toBe("blob:mock-tts-url");
    expect(play).toHaveBeenCalledTimes(1);
    expect(speak).not.toHaveBeenCalled();

    createdAudio.onended();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-tts-url");
  });

  it("falls back to window.speechSynthesis when /api/tts request fails", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("network down"));

    const cancel = vi.fn();
    const speak = vi.fn();
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { cancel, speak },
    });
    globalThis.SpeechSynthesisUtterance = function MockUtterance(text) {
      this.text = text;
      this.lang = "";
    };

    await expect(speakText("வணக்கம்")).resolves.toBe(true);
    expect(cancel).toHaveBeenCalled();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0].lang).toBe("ta-IN");

    await expect(speakText("All clear")).resolves.toBe(true);
    expect(speak.mock.calls[1][0].lang).toBe("en-IN");
  });
});
