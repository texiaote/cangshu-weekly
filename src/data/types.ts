export const CATEGORY_SLUGS = ["news", "tools", "practice", "reads"] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export type CategoryIconId = "i-news" | "i-tools" | "i-practice" | "i-reads";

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
  /** 站内配图路径，例如 `/issues/12/news-1.png`，或 Notion 文件的站内代理路径。没有配图时省略。 */
  image?: string;
};

export type Issue = {
  number: number;
  date: string;
  intro: string;
  /** 站内封面路径，例如 `/issues/12/cover.png`，或 Notion 文件的站内代理路径。没有封面时省略。 */
  cover?: string;
  entries: Partial<Record<CategorySlug, Entry[]>>;
};
