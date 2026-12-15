import type { Entry } from "@/data/types";

export function EntryList({ entries }: { entries: Entry[] }) {
  return (
    <div className="entries">
      {entries.map((entry, index) => (
        <article className={entry.image ? "entry has-thumb" : "entry"} key={`${entry.title}-${index}`}>
          {entry.image ? (
            <figure className="combo">
              <span className="tape tape-l" aria-hidden="true" />
              <span className="tape tape-r" aria-hidden="true" />
              <span className="paper">
                <img src={entry.image} alt={`${entry.title}配图`} />
              </span>
            </figure>
          ) : null}
          <h3 className="entry-title">{entry.title}</h3>
          <p>{entry.summary}</p>
          <p className="source">
            来源：
            <a href={entry.sourceUrl} target="_blank" rel="noopener">
              {entry.sourceName}
            </a>
          </p>
        </article>
      ))}
    </div>
  );
}
