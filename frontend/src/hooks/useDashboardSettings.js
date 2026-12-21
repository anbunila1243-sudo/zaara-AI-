import { useCallback, useEffect, useState } from "react";
import { fetchSettings, updateSetting } from "../api/client";

const DEFAULT_SETTINGS = {
  user_name: "Anbu",
  countdown_title: "New Year 2027",
  countdown_date: "2027-01-01",
  tts_enabled: "false",
};

const DEFAULT_ALLOWED_APPS = ["calc", "chrome", "notepad", "vscode"];
const DEFAULT_ALLOWED_URLS = {
  google: "https://www.google.com",
  youtube: "https://www.youtube.com",
  youtube_music: "https://music.youtube.com",
  thehindu: "https://www.thehindu.com",
  wikipedia: "https://en.wikipedia.org",
};

export function useDashboardSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [allowedApps, setAllowedApps] = useState(DEFAULT_ALLOWED_APPS);
  const [allowedUrls, setAllowedUrls] = useState(DEFAULT_ALLOWED_URLS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSettings()
      .then((data) => {
        if (!active || !data) {
          return;
        }
        if (data.settings) {
          setSettings((prev) => ({ ...prev, ...data.settings }));
        }
        if (Array.isArray(data.allowed_apps)) {
          setAllowedApps(data.allowed_apps);
        }
        if (data.allowed_urls && typeof data.allowed_urls === "object") {
          setAllowedUrls(data.allowed_urls);
        }
        setLoaded(true);
      })
      .catch(() => {
        if (active) {
          setLoaded(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const saveSetting = useCallback(async (key, value) => {
    const res = await updateSetting(key, value);
    if (res?.settings) {
      setSettings((prev) => ({ ...prev, ...res.settings }));
    }
    return res;
  }, []);

  return {
    settings,
    allowedApps,
    allowedUrls,
    loaded,
    saveSetting,
  };
}
