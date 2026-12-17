import { cache } from "react";
import { unstable_cache } from "next/cache";
import { chooseCategories } from "@/data/category-catalog.mjs";
import { normalizeIssues, parseIssueSegment } from "@/data/issue-rules.mjs";
import { placeholderIssues } from "@/data/placeholder-issues";
import publishedFile from "@/data/published-issues.json";
import {
  NOTION_REVALIDATE_SECONDS,
  readPublishedIssuesFromNotion,
  readServerEnv,
  selectIssueSource,
  type IssueSource,
} from "@/data/notion-source.mjs";
import type { Category, Entry, Issue } from "@/data/types";

/**
 * 周刊数据的唯一读取入口。
 * 服务端向 Notion 查询状态为「已发布」的期，结果缓存 60 秒，所以新发布的一期不用重新部署。
 * Notion 没有密钥、请求失败、数据不合格，或还没有任何已发布的期时，改用 published-issues.json。
 * 这份回退文件也是空的，才使用占位内容。页面只调用下面这些函数。
 */

export type CategoryFeedItem = {
  issue: Issue;
  entries: Entry[];
};

export type IssueNeighbors = {
  previous: Issue | null;
  next: Issue | null;
};

function readLocalIssues(): unknown[] {
  if (typeof publishedFile !== "object" || publishedFile === null || !("issues" in publishedFile)) {
    throw new Error("已发布数据缺少 issues 数组");
  }
  if (!Array.isArray(publishedFile.issues)) {
    throw new Error("已发布数据缺少 issues 数组");
  }
  return publishedFile.issues;
}

type LoadedIssues = IssueSource & { categories: Category[] };

async function loadIssueSourceUncached(): Promise<LoadedIssues> {
  let notion: Awaited<ReturnType<typeof readPublishedIssuesFromNotion>>;
  try {
    notion = await readPublishedIssuesFromNotion({
      token: readServerEnv("NOTION_TOKEN"),
      issuesDataSourceId: readServerEnv("NOTION_ISSUES_DATA_SOURCE"),
      entriesDataSourceId: readServerEnv("NOTION_ENTRIES_DATA_SOURCE"),
      categoriesDataSourceId: readServerEnv("NOTION_CATEGORIES_DATA_SOURCE"),
      fetchImpl: (input, init) => fetch(input, init),
      log: (message) => {
        console.warn(`[cangshu] ${message}`);
      },
    });
  } catch {
    console.warn("[cangshu] 读取 Notion 失败，网站改用仓库里的已发布数据。");
    notion = { ok: false, reason: "failed" };
  }

  try {
    const selected = selectIssueSource({
      notion,
      localIssues: readLocalIssues(),
      placeholderIssues,
    });
    return {
      ...selected,
      categories: chooseCategories(selected.source, notion.ok === true ? notion.categories : undefined),
    };
  } catch {
    console.warn("[cangshu] 仓库里的已发布数据也无法使用，网站改用占位内容。");
    return {
      issues: normalizeIssues(placeholderIssues, "占位数据"),
      categories: chooseCategories("local-after-notion-error", undefined),
      placeholder: true,
      source: "local-after-notion-error",
    };
  }
}

const loadIssueSourceCached = unstable_cache(loadIssueSourceUncached, ["cangshu-published-issues"], {
  revalidate: NOTION_REVALIDATE_SECONDS,
});

const loadIssueSource = cache(async () => loadIssueSourceCached());

export async function isUsingPlaceholderIssues(): Promise<boolean> {
  return (await loadIssueSource()).placeholder;
}

export async function getCategories(): Promise<Category[]> {
  return (await loadIssueSource()).categories;
}

export async function getIssues(): Promise<Issue[]> {
  return (await loadIssueSource()).issues;
}

export async function getLatestIssue(): Promise<Issue | null> {
  const issues = await getIssues();
  return issues[0] ?? null;
}

export async function getIssue(number: number): Promise<Issue | null> {
  const issues = await getIssues();
  return issues.find((issue) => issue.number === number) ?? null;
}

/** 比最新一期更早的期，按期号从新到旧。没有更早的期时返回空数组。 */
export async function getPastIssues(): Promise<Issue[]> {
  const issues = await getIssues();
  return issues.slice(1);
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

export async function getCategoryFeed(slug: string): Promise<CategoryFeedItem[]> {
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
  return parseIssueSegment(value);
}
