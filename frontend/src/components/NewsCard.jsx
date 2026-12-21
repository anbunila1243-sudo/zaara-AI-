import { memo } from "react";

export const NewsCard = memo(function NewsCard({ items, error, loading }) {
  return (
    <section
      aria-label="Latest news"
      className="glass-card cmd-card border p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Latest News
        </h2>
        <span className="cmd-text-muted text-[11px]">The Hindu</span>
      </div>

      {loading && (!items || items.length === 0) ? (
        <p className="cmd-text-muted mt-3 text-sm">Loading headlines...</p>
      ) : error || !items || items.length === 0 ? (
        <div className="mt-3 space-y-1" title="RSS feed could not be loaded.">
          <p className="cmd-text-primary text-xl font-semibold">—</p>
          <p className="cmd-text-muted text-xs">News feed unavailable right now.</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item) => (
            <li
              key={item.link}
              className="cmd-elevated rounded-xl border p-2.5 text-xs"
            >
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="cmd-text-primary block font-medium leading-snug underline-offset-2 hover:underline"
              >
                {item.title}
              </a>
              {item.published && (
                <p className="cmd-text-muted mt-1 text-[11px]">
                  {item.published}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
});
