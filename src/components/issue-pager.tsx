import Link from "next/link";
import type { IssueNeighbors } from "@/data/issues";
import { formatIssueLabel, issuePath } from "@/lib/paths";

export function IssuePager({ previous, next }: IssueNeighbors) {
  return (
    <nav className="pager" aria-label="期数导航">
      {previous ? (
        <Link href={issuePath(previous.number)}>
          <span className="dir">← 上一期</span>
          {formatIssueLabel(previous.number)}
        </Link>
      ) : (
        <span className="disabled">
          <span className="dir">← 上一期</span>
          已是最早一期
        </span>
      )}
      {next ? (
        <Link className="next" href={issuePath(next.number)}>
          <span className="dir">下一期 →</span>
          {formatIssueLabel(next.number)}
        </Link>
      ) : (
        <span className="next disabled">
          <span className="dir">下一期 →</span>
          已是最新一期
        </span>
      )}
    </nav>
  );
}
