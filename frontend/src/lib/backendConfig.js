const DEFAULT_HOST = "127.0.0.1";

function normalizeViteBase(rawBase) {
  const trimmed = String(rawBase || "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    return "";
  }
  return trimmed.replace(/\/api$/i, "");
}

function resolveBrowserOrigin(protocolWhenHttp, protocolWhenHttps) {
  const host =
    typeof window !== "undefined" && window.location?.hostname
      ? window.location.hostname
      : DEFAULT_HOST;
  const protocol =
    typeof window !== "undefined" && window.location?.protocol === "https:"
      ? protocolWhenHttps
      : protocolWhenHttp;
  return `${protocol}//${host}:8000`;
}

export function getAccessToken() {
  return String(import.meta.env?.VITE_ACCESS_TOKEN || "").trim();
}

export function getApiBase() {
  const envBase = normalizeViteBase(import.meta.env?.VITE_API_BASE);
  if (envBase) {
    return `${envBase}/api`;
  }
  return `${resolveBrowserOrigin("http:", "https:")}/api`;
}

export function getDefaultWsUrl() {
  const envBase = normalizeViteBase(import.meta.env?.VITE_API_BASE);
  const wsBase = envBase
    ? `${envBase
        .replace(/^https:\/\//i, "wss://")
        .replace(/^http:\/\//i, "ws://")}/ws`
    : `${resolveBrowserOrigin("ws:", "wss:")}/ws`;

  const token = getAccessToken();
  if (!token) {
    return wsBase;
  }
  const sep = wsBase.includes("?") ? "&" : "?";
  return `${wsBase}${sep}token=${encodeURIComponent(token)}`;
}
