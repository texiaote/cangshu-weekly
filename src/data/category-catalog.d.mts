import type { Category } from "./types";

export const FALLBACK_CATEGORY_SLUGS: readonly string[];

export const LEGACY_CATEGORY_SLUGS: readonly string[];

export const CATEGORY_ICON_IDS: readonly string[];

export const CATEGORY_TONE_CLASSES: readonly string[];

export const FALLBACK_CATEGORIES: readonly Category[];

export function isCategorySlug(value: unknown): value is string;

export function isCategoryColor(value: unknown): value is string;

export function categoryWash(color: string): string;

export function chooseCategories(source: string, notionCategories: unknown): Category[];

export function categoryRoute(
  categories: readonly Category[],
  slug: string,
): { kind: "match"; category: Category } | { kind: "redirect"; href: string } | null;
