import type { Category, CategorySlug } from "@/data/types";

const NEWS: Category = {
  slug: "news",
  name: "本周大事",
  iconId: "i-news",
  description: "这周 AI 与科技圈值得关注的动态",
};

const TOOLS: Category = {
  slug: "tools",
  name: "好用工具",
  iconId: "i-tools",
  description: "可以直接去试的工具、应用和开源项目",
};

const PRACTICE: Category = {
  slug: "practice",
  name: "教程与实践",
  iconId: "i-practice",
  description: "使用技巧、工作流和经验总结",
};

const READS: Category = {
  slug: "reads",
  name: "深度阅读",
  iconId: "i-reads",
  description: "值得花时间读的长文、访谈与观点",
};

export const CATEGORIES: readonly Category[] = [NEWS, TOOLS, PRACTICE, READS];

/** 旧分类地址。页面和重定向都把它们转到分类总览，避免留下打不开的页。 */
export const LEGACY_CATEGORY_SLUGS = ["models", "dev", "research", "industry", "opinion"] as const;

export function getCategory(slug: CategorySlug): Category {
  switch (slug) {
    case "news":
      return NEWS;
    case "tools":
      return TOOLS;
    case "practice":
      return PRACTICE;
    case "reads":
      return READS;
    default: {
      const exhaustive: never = slug;
      return exhaustive;
    }
  }
}

export function isCategorySlug(value: string): value is CategorySlug {
  switch (value) {
    case "news":
    case "tools":
    case "practice":
    case "reads":
      return true;
    default:
      return false;
  }
}

export function isLegacyCategorySlug(value: string): boolean {
  switch (value) {
    case "models":
    case "dev":
    case "research":
    case "industry":
    case "opinion":
      return true;
    default:
      return false;
  }
}
