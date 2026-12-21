import { useCallback, useEffect, useRef, useState } from "react";

export function useQrScanner() {
  const supported =
    typeof window !== "undefined" &&
    typeof window.BarcodeDetector === "function" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const [scanning, setScanning] = useState(false);
  const [decodedText, setDecodedText] = useState("");
  const [scanError, setScanError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const stopScan = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  }, []);

  const startScan = useCallback(async () => {
    if (!supported) {
      setScanError("Not supported in this browser");
      return;
    }

    stopScan();
    setScanError("");
    setDecodedText("");

    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      timerRef.current = setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) {
          return;
        }
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0 && codes[0].rawValue) {
            setDecodedText(codes[0].rawValue);
            stopScan();
          }
        } catch {
          // Ignore single-frame decode errors.
        }
      }, 300);
    } catch {
      stopScan();
      setScanError("Camera access denied or unavailable");
    }
  }, [supported, stopScan]);

  useEffect(() => stopScan, [stopScan]);

  return {
    supported,
    scanning,
    decodedText,
    scanError,
    videoRef,
    startScan,
    stopScan,
  };
}
