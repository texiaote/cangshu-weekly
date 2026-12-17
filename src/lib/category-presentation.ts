import type { CSSProperties } from "react";
import { categoryWash } from "@/data/category-catalog.mjs";
import type { Category } from "@/data/types";

/**
 * 回退的四个栏目继续用原来的水彩 class。
 * Notion 栏目把颜色写进已有的 --cat / --wash，class 只为接上现有的「cat-」选择器，不新增样式。
 */
export function categoryPresentation(category: Category): { className: string; style?: CSSProperties } {
  if (category.toneClass) return { className: category.toneClass };
  const color = category.color ?? "#8A6FC0";
  return {
    className: "cat-custom",
    style: {
      "--cat": color,
      "--wash": categoryWash(color),
    } as CSSProperties,
  };
}
