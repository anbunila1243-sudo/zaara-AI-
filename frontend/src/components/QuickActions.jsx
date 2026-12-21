import { memo, useEffect, useRef, useState } from "react";
import { captureScreenshotPng, startScreenRecorder } from "../lib/mediaCapture";
import { QrScannerControl } from "./QrScannerControl";
import { VoiceButton } from "./VoiceButton";

export const QuickActions = memo(function QuickActions({
  allowedApps = [],
  allowedUrls = {},
  connected,
  thinking,
  onOpenApp,
  onOpenUrl,
  onTranslate,
  speechSupported,
  speechListening,
  onToggleSpeech,
  onToast,
}) {
  const [selectedApp, setSelectedApp] = useState(allowedApps[0] || "calc");
  const urlTargets = Object.keys(allowedUrls);
  const [selectedUrl, setSelectedUrl] = useState(urlTargets[0] || "google");
  const [translateText, setTranslateText] = useState("");
  const [recording, setRecording] = useState(false);
  const stopRecorderRef = useRef(null);

  useEffect(() => () => stopRecorderRef.current?.(), []);

  const displaySupported =
    typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);
  const recorderSupported = displaySupported && typeof MediaRecorder !== "undefined";

  const handleScreenshot = async () => {
    try {
      await captureScreenshotPng();
      onToast?.("Screenshot saved as PNG");
    } catch (err) {
      onToast?.(err?.message || "Screenshot failed", "error");
    }
  };

  const handleToggleRecord = async () => {
    if (recording && stopRecorderRef.current) {
      stopRecorderRef.current();
      stopRecorderRef.current = null;
      setRecording(false);
      return;
    }
    try {
      stopRecorderRef.current = await startScreenRecorder(
        () => {
          setRecording(false);
          onToast?.("Recording saved as WEBM");
        },
        (msg) => {
          setRecording(false);
          onToast?.(msg, "error");
        },
      );
      setRecording(true);
    } catch (err) {
      onToast?.(err?.message || "Screen recording failed", "error");
    }
  };

  const handleTranslateSubmit = (e) => {
    e.preventDefault();
    const cleaned = translateText.trim();
    if (!cleaned || !connected || thinking) {
      return;
    }
    onTranslate?.(`Translate to Tamil: ${cleaned}`);
    setTranslateText("");
  };

  return (
    <section
      aria-label="Quick actions controls"
      className="glass-card cmd-card space-y-2.5 border p-3.5"
    >
      <h2 className="cmd-text-muted text-[11px] font-semibold uppercase tracking-[0.16em]">
        Quick Actions
      </h2>

      <div className="flex gap-1.5">
        <select
          aria-label="Select app to open"
          value={selectedApp}
          onChange={(e) => setSelectedApp(e.target.value)}
          className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-2 py-1 text-xs"
        >
          {allowedApps.map((app) => (
            <option key={app} value={app}>
              {app}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onOpenApp?.(selectedApp)}
          className="cmd-elevated cmd-text-secondary rounded-lg border px-2.5 py-1 text-xs font-medium hover:border-red-500/60"
        >
          Open App
        </button>
      </div>

      <div className="flex gap-1.5">
        <select
          aria-label="Select website to open"
          value={selectedUrl}
          onChange={(e) => setSelectedUrl(e.target.value)}
          className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-2 py-1 text-xs"
        >
          {urlTargets.map((target) => (
            <option key={target} value={target}>
              {target}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onOpenUrl?.(selectedUrl)}
          className="cmd-elevated cmd-text-secondary rounded-lg border px-2.5 py-1 text-xs font-medium hover:border-red-500/60"
        >
          Open Web
        </button>
      </div>

      <form onSubmit={handleTranslateSubmit} className="flex gap-1.5">
        <input
          type="text"
          value={translateText}
          onChange={(e) => setTranslateText(e.target.value)}
          placeholder="Translate to Tamil..."
          aria-label="Text to translate to Tamil"
          className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-2.5 py-1 text-xs"
        />
        <button
          type="submit"
          disabled={!connected || thinking || !translateText.trim()}
          className="rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-45"
          style={{
            backgroundColor: "var(--btn-primary-bg)",
            color: "var(--btn-primary-text)",
          }}
        >
          Translate
        </button>
      </form>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={!displaySupported}
          onClick={handleScreenshot}
          title={displaySupported ? "Capture PNG screenshot" : "Not supported in this browser"}
          className="quick-chip cmd-elevated cmd-text-secondary rounded-xl border px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-50"
        >
          {displaySupported ? "Screenshot" : "Not supported in this browser"}
        </button>
        <button
          type="button"
          disabled={!recorderSupported}
          onClick={handleToggleRecord}
          title={recorderSupported ? "Record screen to WEBM" : "Not supported in this browser"}
          className="quick-chip cmd-elevated cmd-text-secondary rounded-xl border px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-50"
        >
          {!recorderSupported
            ? "Not supported"
            : recording
              ? "Stop Record"
              : "Record Screen"}
        </button>
      </div>

      <VoiceButton
        variant="tile"
        supported={speechSupported}
        listening={speechListening}
        onToggle={onToggleSpeech}
      />

      <QrScannerControl onToast={onToast} />
    </section>
  );
});
