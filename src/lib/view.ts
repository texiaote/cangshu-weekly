import type { Category, Entry, Issue } from "@/data/types";

export type IssueGroup = {
  category: Category;
  entries: Entry[];
};

/** 栏目顺序跟当前栏目表走。这一期没有条目的栏目不显示。 */
export function visibleGroups(issue: Issue, categories: readonly Category[]): IssueGroup[] {
  return categories.flatMap((category) => {
    const entries = issue.entries[category.slug] ?? [];
    if (entries.length === 0) return [];
    return [{ category, entries }];
  });
}
