import { afterEach, describe, expect, it, vi } from "vitest";
import { getAccessToken, getApiBase, getDefaultWsUrl } from "./backendConfig";

describe("backendConfig", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("derives API and WS URLs from window.location when Vite env vars are unset", () => {
    vi.stubEnv("VITE_API_BASE", "");
    vi.stubEnv("VITE_ACCESS_TOKEN", "");

    const host = window.location.hostname || "127.0.0.1";
    expect(getAccessToken()).toBe("");
    expect(getApiBase()).toBe(`http://${host}:8000/api`);
    expect(getDefaultWsUrl()).toBe(`ws://${host}:8000/ws`);
  });

  it("uses VITE_API_BASE and appends encoded VITE_ACCESS_TOKEN to WS URL", () => {
    vi.stubEnv("VITE_API_BASE", "https://zaara-api.onrender.com/");
    vi.stubEnv("VITE_ACCESS_TOKEN", "gate token+1");

    expect(getApiBase()).toBe("https://zaara-api.onrender.com/api");
    expect(getDefaultWsUrl()).toBe(
      "wss://zaara-api.onrender.com/ws?token=gate%20token%2B1",
    );
  });
});
