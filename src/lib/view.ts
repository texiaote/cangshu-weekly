import { CATEGORIES } from "@/data/categories";
import type { Category, Entry, Issue } from "@/data/types";

export type IssueGroup = {
  category: Category;
  entries: Entry[];
};

export function visibleGroups(issue: Issue): IssueGroup[] {
  return CATEGORIES.flatMap((category) => {
    const entries = issue.entries[category.slug] ?? [];
    if (entries.length === 0) return [];
    return [{ category, entries }];
  });
}
