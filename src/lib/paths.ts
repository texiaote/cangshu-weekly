import type { CategorySlug } from "@/data/types";
import { formatIssueLabel, issueSegment } from "@/data/issue-rules.mjs";

export { formatIssueLabel, issueSegment };

export function issuePath(number: number): string {
  return `/issues/${issueSegment(number)}/`;
}

export function categoryPath(slug: CategorySlug): string {
  return `/categories/${slug}/`;
}

export function leadSentence(intro: string): string {
  const trimmed = intro.trim();
  const index = trimmed.indexOf("。");
  if (index === -1) return trimmed;
  return trimmed.slice(0, index + 1);
}
