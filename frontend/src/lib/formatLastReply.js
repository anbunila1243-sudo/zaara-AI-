/**
 * Format a measured send-to-reply duration in milliseconds.
 * Returns "—" when no reply timing has been measured yet.
 */
export function formatLastReply(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return "—";
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}
