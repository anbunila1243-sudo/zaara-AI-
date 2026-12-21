import { memo } from "react";

export const WeatherCard = memo(function WeatherCard({ data, loading }) {
  const unavailable = !data || Boolean(data.error);

  return (
    <section
      aria-label="Chennai weather"
      className="glass-card cmd-card border p-4"
      title={unavailable ? "Weather service unavailable right now." : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Weather · Chennai
        </h2>
        <span className="cmd-text-muted text-[11px]">Open-Meteo</span>
      </div>

      {loading && !data ? (
        <p className="cmd-text-muted mt-3 text-sm">Loading weather...</p>
      ) : unavailable ? (
        <div
          className="mt-3 space-y-1"
          title="Could not fetch weather data from Open-Meteo."
        >
          <p className="cmd-text-primary text-2xl font-semibold">—</p>
          <p className="cmd-text-muted text-xs">Weather data unavailable</p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="flex items-baseline gap-2.5">
            <span className="cmd-text-primary text-3xl font-semibold">
              {data.temperature_c ?? "—"}°C
            </span>
            <span className="cmd-text-secondary text-xs capitalize">
              {data.condition || "—"}
            </span>
          </div>
          <div className="cmd-text-muted flex flex-wrap gap-4 text-xs">
            <span>Humidity: {data.humidity ?? "—"}%</span>
            <span>Wind: {data.wind_kmh ?? "—"} km/h</span>
          </div>
        </div>
      )}
    </section>
  );
});
