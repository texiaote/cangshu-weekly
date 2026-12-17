import type { Issue } from "./types";

/** 栏目库不可用时，仓库回退数据仍只接受这四个标识。 */
export const CATEGORY_SLUGS: readonly string[];

export function formatIssueLabel(number: number): string;

export function issueSegment(number: number): string;

export function parseIssueSegment(value: string): number | null;

export function normalizeIssues(
  issues: readonly unknown[],
  sourceLabel: string,
  allowedSlugs?: readonly string[],
): Issue[];
