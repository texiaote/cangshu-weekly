import Link from "next/link";
import type { Issue } from "@/data/types";
import { formatIssueLabel, issuePath, leadSentence } from "@/lib/paths";

export function IssueList({ issues }: { issues: Issue[] }) {
  return (
    <ul className="issue-list">
      {issues.map((issue) => (
        <li key={issue.number}>
          <Link className="row" href={issuePath(issue.number)}>
            <span className="no">{formatIssueLabel(issue.number)}</span>
            <span className="date">{issue.date}</span>
            <span className="one">{leadSentence(issue.intro)}</span>
            <span className="go" aria-hidden="true">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
