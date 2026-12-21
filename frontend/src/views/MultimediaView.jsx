import { memo, useState } from "react";
import { VoiceButton } from "../components/VoiceButton";

export const MultimediaView = memo(function MultimediaView({
  connected,
  thinking,
  onOpenUrl,
  onSend,
  speechSupported,
  speechListening,
  onToggleSpeech,
}) {
  const [query, setQuery] = useState("");

  const handleYoutubeSearch = (e) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned || !connected || thinking) {
      return;
    }
    if (onSend?.(`YouTube-la ${cleaned} play pannu`)) {
      setQuery("");
    }
  };

  return (
    <div className="panel-switch-enter grid h-full grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
      <section
        aria-label="Media launch shortcuts"
        className="glass-card cmd-card border p-4"
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Media Launchers
        </h2>
        <p className="cmd-text-muted mt-1 text-xs">
          Opens allowlisted HTTPS media sites in your default browser.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenUrl?.("youtube")}
            className="quick-chip cmd-elevated cmd-text-primary rounded-xl border px-4 py-2 text-xs font-medium"
          >
            Open YouTube
          </button>
          <button
            type="button"
            onClick={() => onOpenUrl?.("youtube_music")}
            className="quick-chip cmd-elevated cmd-text-primary rounded-xl border px-4 py-2 text-xs font-medium"
          >
            Open YouTube Music
          </button>
          <button
            type="button"
            onClick={() => onOpenUrl?.("google")}
            className="quick-chip cmd-elevated cmd-text-primary rounded-xl border px-4 py-2 text-xs font-medium"
          >
            Open Google
          </button>
        </div>
      </section>

      <section
        aria-label="YouTube search via Zaara"
        className="glass-card cmd-card border p-4"
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          YouTube Search
        </h2>
        <p className="cmd-text-muted mt-1 text-xs">
          Sends your query through Zaara chat to launch YouTube.
        </p>

        <form onSubmit={handleYoutubeSearch} className="mt-4 flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Song or video query..."
            aria-label="YouTube search query"
            className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={!connected || thinking || !query.trim()}
            className="rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-45"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            Play
          </button>
        </form>
      </section>

      <section
        aria-label="Speech to text dictation"
        className="glass-card cmd-card border p-4 md:col-span-2"
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Speech to Text
        </h2>
        <p className="cmd-text-muted mt-1 text-xs">
          Dictates English/Indian speech directly into the message bar without auto-sending.
        </p>
        <div className="mt-3 max-w-xs">
          <VoiceButton
            variant="tile"
            label="Speech to Text"
            supported={speechSupported}
            listening={speechListening}
            onToggle={onToggleSpeech}
          />
        </div>
      </section>
    </div>
  );
});
