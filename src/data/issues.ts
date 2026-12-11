import { normalizeIssues } from "@/data/issue-rules.mjs";
import { placeholderIssues } from "@/data/placeholder-issues";
import publishedFile from "@/data/published-issues.json";
import type { CategorySlug, Entry, Issue } from "@/data/types";

/**
 * 周刊数据的唯一读取入口。
 * 有已发布的期时读 published-issues.json；issues 为空时回退到占位内容。
 * 页面只调用下面这些函数，不要在别处读数据文件。
 */

export type CategoryFeedItem = {
  issue: Issue;
  entries: Entry[];
};

export type IssueNeighbors = {
  previous: Issue | null;
  next: Issue | null;
};

function readPublishedIssues(): unknown[] {
  if (typeof publishedFile !== "object" || publishedFile === null || !("issues" in publishedFile)) {
    throw new Error("已发布数据缺少 issues 数组");
  }
  if (!Array.isArray(publishedFile.issues)) {
    throw new Error("已发布数据缺少 issues 数组");
  }
  return publishedFile.issues;
}

function loadIssues(): { issues: Issue[]; placeholder: boolean } {
  const published = readPublishedIssues();
  const placeholder = published.length === 0;
  const issues = normalizeIssues(placeholder ? placeholderIssues : published, placeholder ? "占位数据" : "已发布数据");
  return { issues, placeholder };
}

export function isUsingPlaceholderIssues(): boolean {
  return loadIssues().placeholder;
}

export async function getIssues(): Promise<Issue[]> {
  return loadIssues().issues;
}

export async function getLatestIssue(): Promise<Issue | null> {
  const issues = await getIssues();
  return issues[0] ?? null;
}

export async function getIssue(number: number): Promise<Issue | null> {
  const issues = await getIssues();
  return issues.find((issue) => issue.number === number) ?? null;
}

export async function getPastIssues(limit: number): Promise<Issue[]> {
  const issues = await getIssues();
  return issues.slice(1, 1 + limit);
}

export async function getIssueNeighbors(number: number): Promise<IssueNeighbors> {
  const issues = await getIssues();
  const index = issues.findIndex((issue) => issue.number === number);
  if (index === -1) {
    return { previous: null, next: null };
  }
  return {
    previous: issues[index + 1] ?? null,
    next: issues[index - 1] ?? null,
  };
}

export async function getCategoryFeed(slug: CategorySlug): Promise<CategoryFeedItem[]> {
  const issues = await getIssues();
  const feed: CategoryFeedItem[] = [];
  for (const issue of issues) {
    const entries = issue.entries[slug] ?? [];
    if (entries.length === 0) continue;
    feed.push({ issue, entries });
  }
  return feed;
}

export function parseIssueNumber(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return null;
  return number;
}
