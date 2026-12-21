import { useCallback, useEffect, useState } from "react";
import { fetchSystemSnapshot } from "../api/client";

const POLL_INTERVAL_MS = 2000;
const MAX_SPARKLINE_POINTS = 30;

/**
 * Poll GET /api/system every 2 seconds while the tab is visible,
 * retaining the last 30 samples for sparklines.
 */
export function useSystemTelemetry(enabled = true) {
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState(false);
  const [cpuHistory, setCpuHistory] = useState([]);
  const [ramHistory, setRamHistory] = useState([]);
  const [diskHistory, setDiskHistory] = useState([]);

  const pollOnce = useCallback(async () => {
    if (typeof document !== "undefined" && document.hidden) {
      return;
    }
    try {
      const data = await fetchSystemSnapshot();
      setSnapshot(data);
      setError(false);
      if (typeof data?.cpu_percent === "number") {
        setCpuHistory((prev) =>
          [...prev, data.cpu_percent].slice(-MAX_SPARKLINE_POINTS),
        );
      }
      if (typeof data?.ram_percent === "number") {
        setRamHistory((prev) =>
          [...prev, data.ram_percent].slice(-MAX_SPARKLINE_POINTS),
        );
      }
      if (typeof data?.disk_percent === "number") {
        setDiskHistory((prev) =>
          [...prev, data.disk_percent].slice(-MAX_SPARKLINE_POINTS),
        );
      }
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let intervalId = null;
    const startPolling = () => {
      if (intervalId !== null || (typeof document !== "undefined" && document.hidden)) {
        return;
      }
      pollOnce();
      intervalId = setInterval(pollOnce, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        startPolling();
      }
    };

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, pollOnce]);

  return {
    snapshot,
    error,
    cpuHistory,
    ramHistory,
    diskHistory,
  };
}
