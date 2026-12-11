import { CATEGORIES } from "@/data/categories";
import { placeholderIssues } from "@/data/placeholder-issues";
import type { CategorySlug, Entry, Issue } from "@/data/types";

/**
 * 周刊数据的唯一读取入口。
 * 现在返回 placeholder-issues.ts 里的占位内容。
 * 接入 Notion 时只替换这个文件的实现，页面继续调用下面这些函数。
 */

export type CategoryFeedItem = {
  issue: Issue;
  entries: Entry[];
};

export type IssueNeighbors = {
  previous: Issue | null;
  next: Issue | null;
};

const CATEGORY_SLUG_SET: ReadonlySet<string> = new Set(CATEGORIES.map((category) => category.slug));

function normalizeIssue(issue: Issue): Issue {
  if (!Number.isInteger(issue.number) || issue.number <= 0) {
    throw new Error(`占位数据的期号无效：${String(issue.number)}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issue.date)) {
    throw new Error(`第 ${issue.number} 期的日期需要是 YYYY-MM-DD`);
  }
  const intro = issue.intro.trim();
  if (intro.length === 0) {
    throw new Error(`第 ${issue.number} 期缺少导读`);
  }

  for (const key of Object.keys(issue.entries)) {
    if (!CATEGORY_SLUG_SET.has(key)) {
      throw new Error(`第 ${issue.number} 期有未知分类：${key}`);
    }
  }

  const entries: Issue["entries"] = {};
  for (const category of CATEGORIES) {
    const list = issue.entries[category.slug];
    if (!list || list.length === 0) continue;
    entries[category.slug] = list.map((item) => {
      const title = item.title.trim();
      const summary = item.summary.trim();
      const sourceUrl = item.sourceUrl.trim();
      const sourceName = item.sourceName.trim();
      if (title.length === 0 || summary.length === 0 || sourceName.length === 0 || !sourceUrl.startsWith("https://")) {
        throw new Error(`第 ${issue.number} 期有条目缺少标题、梳理、来源名或 https 来源链接`);
      }
      return { title, summary, sourceUrl, sourceName };
    });
  }

  const entryCount = CATEGORIES.reduce((total, category) => total + (entries[category.slug]?.length ?? 0), 0);
  if (entryCount === 0) {
    throw new Error(`第 ${issue.number} 期没有任何条目`);
  }

  return { number: issue.number, date: issue.date, intro, entries };
}

function loadIssues(): Issue[] {
  const seen = new Set<number>();
  const issues = placeholderIssues.map((issue) => {
    const normalized = normalizeIssue(issue);
    if (seen.has(normalized.number)) {
      throw new Error(`占位数据的期号重复：${normalized.number}`);
    }
    seen.add(normalized.number);
    return normalized;
  });
  issues.sort((a, b) => b.number - a.number);
  return issues;
}

export async function getIssues(): Promise<Issue[]> {
  return loadIssues();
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
