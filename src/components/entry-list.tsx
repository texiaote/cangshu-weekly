import type { CSSProperties } from "react";
import type { Entry } from "@/data/types";
import { tapesForEntry, type EntryTape } from "@/lib/entry-tapes";

function tapeStyle(tape: EntryTape): CSSProperties {
  return {
    "--tape-shift": `${tape.shift}%`,
    "--tape-rot": `${tape.rotate}deg`,
    "--tape-length": `${tape.length}px`,
  } as CSSProperties;
}

export function EntryList({ entries, issueNumber }: { entries: Entry[]; issueNumber: number }) {
  return (
    <div className="entries">
      {entries.map((entry, index) => {
        const tapes = entry.image ? tapesForEntry(issueNumber, index, entry.title) : [];
        return (
          <article className={entry.image ? "entry has-thumb" : "entry"} key={`${entry.title}-${index}`}>
            {entry.image ? (
              <figure
                className="combo"
                data-tape-count={tapes.length}
                data-tape-sides={tapes.map((tape) => tape.side).join(" ")}
              >
                {tapes.map((tape) => (
                  <span
                    key={tape.side}
                    className={`tape tape-${tape.side} tape-${tape.color}`}
                    style={tapeStyle(tape)}
                    aria-hidden="true"
                  />
                ))}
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
        );
      })}
    </div>
  );
}
