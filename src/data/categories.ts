import type { Category, CategorySlug } from "@/data/types";

const MODELS: Category = {
  slug: "models",
  name: "模型与产品",
  iconId: "i-models",
  description: "查看该分类下各期的条目",
};

const DEV: Category = {
  slug: "dev",
  name: "开发与工具",
  iconId: "i-dev",
  description: "查看该分类下各期的条目",
};

const RESEARCH: Category = {
  slug: "research",
  name: "研究与论文",
  iconId: "i-research",
  description: "查看该分类下各期的条目",
};

const INDUSTRY: Category = {
  slug: "industry",
  name: "行业与公司",
  iconId: "i-industry",
  description: "查看该分类下各期的条目",
};

const OPINION: Category = {
  slug: "opinion",
  name: "观点与长文",
  iconId: "i-opinion",
  description: "查看该分类下各期的条目",
};

export const CATEGORIES: readonly Category[] = [MODELS, DEV, RESEARCH, INDUSTRY, OPINION];

export function getCategory(slug: CategorySlug): Category {
  switch (slug) {
    case "models":
      return MODELS;
    case "dev":
      return DEV;
    case "research":
      return RESEARCH;
    case "industry":
      return INDUSTRY;
    case "opinion":
      return OPINION;
    default: {
      const exhaustive: never = slug;
      return exhaustive;
    }
  }
}

export function isCategorySlug(value: string): value is CategorySlug {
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
