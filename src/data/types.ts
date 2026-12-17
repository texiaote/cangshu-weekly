export type CategoryIconId = "i-news" | "i-tools" | "i-practice" | "i-reads";

export type CategoryToneClass = "cat-news" | "cat-tools" | "cat-practice" | "cat-reads";

export type Category = {
  slug: string;
  name: string;
  description: string;
  iconId: CategoryIconId;
  /** 只有回退的四个栏目使用现成水彩 class。Notion 栏目用 color。 */
  toneClass?: CategoryToneClass;
  /** `#rrggbb`。来自 Notion 栏目的「颜色」。 */
  color?: string;
  /** 旧地址。命中后转到这个栏目，避免改名后留下打不开的页。 */
  aliases?: readonly string[];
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
  entries: Partial<Record<string, Entry[]>>;
};
