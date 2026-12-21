import { getAccessToken, getApiBase } from "../lib/backendConfig";

export { getApiBase };

function buildHeaders(extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson(path, options = {}) {
  const response = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers: buildHeaders(options.headers),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      typeof payload?.detail === "string"
        ? payload.detail
        : `Request failed (${response.status})`;
    throw new Error(detail);
  }
  return payload;
}

export function fetchSystemSnapshot() {
  return requestJson("/system");
}

export function fetchWeather() {
  return requestJson("/weather");
}

export function fetchNews() {
  return requestJson("/news");
}

export function fetchTodos() {
  return requestJson("/todos");
}

export function createTodo(text) {
  return requestJson("/todos", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function updateTodo(id, patch) {
  return requestJson(`/todos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteTodo(id) {
  return requestJson(`/todos/${id}`, { method: "DELETE" });
}

export function fetchEvents() {
  return requestJson("/events");
}

export function createEvent(event) {
  return requestJson("/events", {
    method: "POST",
    body: JSON.stringify(event),
  });
}

export function deleteEvent(id) {
  return requestJson(`/events/${id}`, { method: "DELETE" });
}

export function fetchSettings() {
  return requestJson("/settings");
}

export function updateSetting(key, value) {
  return requestJson("/settings", {
    method: "PUT",
    body: JSON.stringify({ key, value: String(value) }),
  });
}

export function openUrlTarget(target) {
  return requestJson("/open-url", {
    method: "POST",
    body: JSON.stringify({ target }),
  });
}

export function openAllowlistedApp(name) {
  return requestJson("/open-app", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function synthesizeSpeech(text, { signal } = {}) {
  const response = await fetch(`${getApiBase()}/tts`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify({ text }),
    signal,
  });
  if (!response.ok) {
    throw new Error(`TTS request failed (${response.status})`);
  }
  return response.blob();
}
