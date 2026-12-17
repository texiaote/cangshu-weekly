import type { Category, Issue } from "./types";

export const NOTION_VERSION: string;
export const NOTION_REVALIDATE_SECONDS: number;
export const COVER_FILE_PROPERTY: string;
export const ENTRY_FILE_PROPERTY: string;
export const ISSUES_DATABASE_ID: string;
export const ENTRIES_DATABASE_ID: string;
export const DEFAULT_ISSUES_DATA_SOURCE_ID: string;
export const DEFAULT_ENTRIES_DATA_SOURCE_ID: string;

export function readServerEnv(name: string): string | undefined;

export function notionImagePath(pageId: string, slot: string): string | null;

export type NotionReadResult =
  | { ok: true; issues: Issue[]; categories?: Category[] }
  | { ok: false; reason: string };

export type IssueSourceName = "notion" | "local-after-empty-notion" | "local-after-notion-error";

export type IssueSource = {
  issues: Issue[];
  placeholder: boolean;
  source: IssueSourceName;
};

type FetchInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

type FetchImpl = (input: string, init?: FetchInit) => Promise<Response>;

export function readPublishedIssuesFromNotion(options: {
  token?: string | null;
  issuesDataSourceId?: string | null;
  entriesDataSourceId?: string | null;
  categoriesDataSourceId?: string | null;
  fetchImpl?: FetchImpl;
  log?: (message: string) => void;
}): Promise<NotionReadResult>;

export function selectIssueSource(input: {
  notion: NotionReadResult;
  localIssues: readonly unknown[];
  placeholderIssues: readonly unknown[];
}): IssueSource;

export function resolveNotionImageUrl(options: {
  token?: string | null;
  pageId: string;
  slot: string;
  fetchImpl?: FetchImpl;
  issuesDatabaseId?: string;
  entriesDatabaseId?: string;
  issuesDataSourceId?: string;
  entriesDataSourceId?: string;
}): Promise<string | null>;
