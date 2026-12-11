import type { Entry } from "@/data/types";

export function EntryList({ entries }: { entries: Entry[] }) {
  return (
    <div className="entries">
      {entries.map((entry, index) => (
        <article className="entry" key={`${entry.title}-${index}`}>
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
