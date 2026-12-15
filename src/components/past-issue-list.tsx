import Link from "next/link";
import type { Issue } from "@/data/types";
import { formatIssueLabel, issuePath } from "@/lib/paths";

export function PastIssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) return null;
  return (
    <ul className="past-list">
      {issues.map((issue) => (
        <li key={issue.number}>
          <Link className={issue.cover ? "past-row" : "past-row past-row-plain"} href={issuePath(issue.number)}>
            {issue.cover ? (
              <figure className="thumb">
                <img src={issue.cover} alt={`${formatIssueLabel(issue.number)}封面`} width={1280} height={720} />
              </figure>
            ) : null}
            <div>
              <div className="past-meta">
                <span className="no">{formatIssueLabel(issue.number)}</span>
                <span className="date">{issue.date}</span>
              </div>
              <p className="blurb">{issue.intro}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
