import type { CategorySlug, Issue } from "./types";

export const CATEGORY_SLUGS: readonly CategorySlug[];

export function normalizeIssues(issues: readonly unknown[], sourceLabel: string): Issue[];
