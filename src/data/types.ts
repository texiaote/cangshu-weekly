export const CATEGORY_SLUGS = ["models", "dev", "research", "industry", "opinion"] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export type CategoryIconId = "i-models" | "i-dev" | "i-research" | "i-industry" | "i-opinion";

export type Category = {
  slug: CategorySlug;
  name: string;
  iconId: CategoryIconId;
  description: string;
};

export type Entry = {
  title: string;
  summary: string;
  sourceUrl: string;
  sourceName: string;
};

export type Issue = {
  number: number;
  date: string;
  intro: string;
  entries: Partial<Record<CategorySlug, Entry[]>>;
};
