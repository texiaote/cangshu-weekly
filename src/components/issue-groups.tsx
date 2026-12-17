import Link from "next/link";
import { EntryList } from "@/components/entry-list";
import { Icon } from "@/components/svg-sprite";
import type { Category, Issue } from "@/data/types";
import { categoryPresentation } from "@/lib/category-presentation";
import { categoryPath } from "@/lib/paths";
import { visibleGroups } from "@/lib/view";

export function IssueGroups({ issue, categories }: { issue: Issue; categories: readonly Category[] }) {
  const groups = visibleGroups(issue, categories);
  return (
    <>
      {groups.map((group) => {
        const presentation = categoryPresentation(group.category);
        return (
          <section className={`group ${presentation.className}`} key={group.category.slug} style={presentation.style}>
            <h2 className="group-title">
              <Link className="pill" href={categoryPath(group.category.slug)}>
                <span className="ico">
                  <Icon id={group.category.iconId} />
                </span>
                {group.category.name}
              </Link>
              <span className="count">{group.entries.length} 条</span>
            </h2>
            <EntryList entries={group.entries} issueNumber={issue.number} />
          </section>
        );
      })}
    </>
  );
}
