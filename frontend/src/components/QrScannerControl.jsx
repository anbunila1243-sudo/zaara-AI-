import { memo, useState } from "react";
import { useQrScanner } from "../hooks/useQrScanner";

export const QrScannerControl = memo(function QrScannerControl({ onToast }) {
  const {
    supported,
    scanning,
    decodedText,
    scanError,
    videoRef,
    startScan,
    stopScan,
  } = useQrScanner();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!decodedText) {
      return;
    }
    try {
      await navigator.clipboard?.writeText(decodedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
      onToast?.("Copied QR text");
    } catch {
      onToast?.("Failed to copy QR text", "error");
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={!supported}
        onClick={scanning ? stopScan : startScan}
        title={supported ? "Scan QR code with webcam" : "Not supported in this browser"}
        className="quick-chip cmd-elevated cmd-text-secondary w-full rounded-xl border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50"
      >
        {!supported
          ? "QR Scanner · Not supported in this browser"
          : scanning
            ? "Stop QR Scan"
            : "QR Scanner"}
      </button>

      {scanning && (
        <video
          ref={videoRef}
          muted
          playsInline
          className="h-28 w-full rounded-lg border object-cover"
          style={{ borderColor: "var(--border-subtle)" }}
        />
      )}

      {scanError && <p className="text-[11px] text-red-400">{scanError}</p>}

      {decodedText && (
        <div className="cmd-elevated flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs">
          <span className="cmd-text-primary truncate">{decodedText}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 font-semibold text-red-400"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
    </div>
  );
});
