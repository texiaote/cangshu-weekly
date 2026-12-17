/**
 * 栏目的回退名单，以及 Notion 栏目数据的形状检查。
 * 日常新增、改名、排序、说明和颜色都在 Notion 栏目库里改。
 * 读不到栏目库、库是空的，或数据和已发布的期对不上时，网站用下面这四个栏目。
 */

export const FALLBACK_CATEGORY_SLUGS = ["news", "tools", "practice", "reads"];

/** 更早一版的分类地址。页面把它们转到分类总览，避免留下打不开的页。 */
export const LEGACY_CATEGORY_SLUGS = ["models", "dev", "research", "industry", "opinion"];

export const CATEGORY_ICON_IDS = ["i-news", "i-tools", "i-practice", "i-reads"];

export const CATEGORY_TONE_CLASSES = ["cat-news", "cat-tools", "cat-practice", "cat-reads"];

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/;
const FALLBACK_SLUG_SET = new Set(FALLBACK_CATEGORY_SLUGS);
const LEGACY_SLUG_SET = new Set(LEGACY_CATEGORY_SLUGS);

export const FALLBACK_CATEGORIES = [
  {
    slug: "news",
    name: "本周大事",
    iconId: "i-news",
    description: "这周 AI 与科技圈值得关注的动态",
    toneClass: "cat-news",
  },
  {
    slug: "tools",
    name: "好用工具",
    iconId: "i-tools",
    description: "可以直接去试的工具、应用和开源项目",
    toneClass: "cat-tools",
  },
  {
    slug: "practice",
    name: "教程与实践",
    iconId: "i-practice",
    description: "使用技巧、工作流和经验总结",
    toneClass: "cat-practice",
  },
  {
    slug: "reads",
    name: "深度阅读",
    iconId: "i-reads",
    description: "值得花时间读的长文、访谈与观点",
    toneClass: "cat-reads",
  },
];

export function isCategorySlug(value) {
  return typeof value === "string" && value.length <= 64 && SLUG_PATTERN.test(value);
}

export function isCategoryColor(value) {
  return typeof value === "string" && COLOR_PATTERN.test(value);
}

/** 把栏目颜色调成现有水彩条用的浅色。不新增样式，只给已有的 --wash 变量一个值。 */
export function categoryWash(color) {
  const hex = typeof color === "string" ? color.toLowerCase() : "";
  if (!COLOR_PATTERN.test(hex)) return "rgba(182, 166, 224, 0.85)";
  const mix = (channel) => Math.round(channel * 0.45 + 255 * 0.55);
  const red = mix(Number.parseInt(hex.slice(1, 3), 16));
  const green = mix(Number.parseInt(hex.slice(3, 5), 16));
  const blue = mix(Number.parseInt(hex.slice(5, 7), 16));
  return `rgba(${red}, ${green}, ${blue}, 0.85)`;
}

function acceptPublicCategories(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  const categories = [];
  const slugs = new Set();
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    if (!isCategorySlug(item.slug) || slugs.has(item.slug)) return null;
    if (typeof item.name !== "string" || item.name.trim().length === 0) return null;
    if (typeof item.description !== "string") return null;
    if (!CATEGORY_ICON_IDS.includes(item.iconId)) return null;
    const category = {
      slug: item.slug,
      name: item.name,
      description: item.description,
      iconId: item.iconId,
    };
    if (item.color != null) {
      if (!isCategoryColor(item.color)) return null;
      category.color = item.color;
    }
    if (item.toneClass != null) {
      if (!CATEGORY_TONE_CLASSES.includes(item.toneClass)) return null;
      category.toneClass = item.toneClass;
    }
    if (!category.color && !category.toneClass) return null;
    if (item.aliases != null) {
      if (!Array.isArray(item.aliases)) return null;
      const aliases = [];
      for (const alias of item.aliases) {
        if (!isCategorySlug(alias) || alias === item.slug || aliases.includes(alias)) return null;
        aliases.push(alias);
      }
      if (aliases.length > 0) category.aliases = aliases;
    }
    slugs.add(item.slug);
    categories.push(category);
  }
  return categories;
}

/** Notion 期用栏目库。回退到期号文件或占位内容时，仍用原来的四个栏目。 */
export function chooseCategories(source, notionCategories) {
  if (source === "notion") {
    const parsed = acceptPublicCategories(notionCategories);
    if (parsed) return parsed;
  }
  return FALLBACK_CATEGORIES;
}

export function categoryRoute(categories, slug) {
  if (typeof slug !== "string" || !Array.isArray(categories)) return null;
  const match = categories.find((category) => category.slug === slug);
  if (match) return { kind: "match", category: match };
  const aliasOwner = categories.find(
    (category) => Array.isArray(category.aliases) && category.aliases.includes(slug),
  );
  if (aliasOwner) return { kind: "redirect", href: `/categories/${aliasOwner.slug}/` };
  if (LEGACY_SLUG_SET.has(slug) || FALLBACK_SLUG_SET.has(slug)) {
    return { kind: "redirect", href: "/categories/" };
  }
  return null;
}
