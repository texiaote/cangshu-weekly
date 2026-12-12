import type { CategorySlug, Issue } from "./types";

export const CATEGORY_SLUGS: readonly CategorySlug[];

export function formatIssueLabel(number: number): string;

export function issueSegment(number: number): string;

export function parseIssueSegment(value: string): number | null;

export function normalizeIssues(issues: readonly unknown[], sourceLabel: string): Issue[];
