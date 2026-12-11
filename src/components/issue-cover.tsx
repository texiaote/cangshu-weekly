import type { Issue } from "@/data/types";
import { formatIssueLabel } from "@/lib/paths";

export function IssueCover({ issue }: { issue: Issue }) {
  if (!issue.cover) return null;
  return (
    <figure className="cover cover-top">
      <img src={issue.cover} alt={`${formatIssueLabel(issue.number)}封面`} width={1200} height={500} />
    </figure>
  );
}
