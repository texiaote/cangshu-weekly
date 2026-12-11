import type { CategorySlug } from "@/data/types";

export function issuePath(number: number): string {
  return `/issues/${number}/`;
}

export function categoryPath(slug: CategorySlug): string {
  return `/categories/${slug}/`;
}

export function formatIssueLabel(number: number): string {
  return `第 ${number} 期`;
}

export function leadSentence(intro: string): string {
  const trimmed = intro.trim();
  const index = trimmed.indexOf("。");
  if (index === -1) return trimmed;
  return trimmed.slice(0, index + 1);
}
