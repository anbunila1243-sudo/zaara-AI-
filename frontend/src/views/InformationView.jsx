import { memo, useCallback, useEffect, useState } from "react";
import { fetchNews, fetchWeather } from "../api/client";
import { ClockCard } from "../components/ClockCard";
import { CountdownCard } from "../components/CountdownCard";
import { NewsCard } from "../components/NewsCard";
import { WeatherCard } from "../components/WeatherCard";

export const InformationView = memo(function InformationView({
  settings,
  onSaveSetting,
  onToast,
}) {
  const [weather, setWeather] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [news, setNews] = useState({ items: [], error: null });
  const [loadingNews, setLoadingNews] = useState(true);

  useEffect(() => {
    let active = true;

    fetchWeather()
      .then((data) => {
        if (active) {
          setWeather(data);
        }
      })
      .catch(() => {
        if (active) {
          setWeather({ error: "unavailable" });
        }
      })
      .finally(() => {
        if (active) {
          setLoadingWeather(false);
        }
      });

    fetchNews()
      .then((data) => {
        if (active) {
          setNews({ items: data.items || [], error: data.error || null });
        }
      })
      .catch(() => {
        if (active) {
          setNews({ items: [], error: "unavailable" });
        }
      })
      .finally(() => {
        if (active) {
          setLoadingNews(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSaveCountdown = useCallback(
    async (title, date) => {
      try {
        await onSaveSetting("countdown_title", title);
        await onSaveSetting("countdown_date", date);
        onToast?.("Countdown saved");
      } catch (err) {
        onToast?.(err?.message || "Could not save countdown", "error");
        throw err;
      }
    },
    [onSaveSetting, onToast],
  );

  return (
    <div className="panel-switch-enter grid h-full grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-2">
      <WeatherCard data={weather} loading={loadingWeather} />
      <CountdownCard
        title={settings.countdown_title}
        date={settings.countdown_date}
        onSave={handleSaveCountdown}
      />
      <ClockCard />
      <div className="lg:col-span-2">
        <NewsCard items={news.items} error={news.error} loading={loadingNews} />
      </div>
    </div>
  );
});
