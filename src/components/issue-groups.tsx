import Link from "next/link";
import { EntryList } from "@/components/entry-list";
import { Icon } from "@/components/svg-sprite";
import type { Issue } from "@/data/types";
import { categoryPath } from "@/lib/paths";
import { visibleGroups } from "@/lib/view";

export function IssueGroups({ issue }: { issue: Issue }) {
  const groups = visibleGroups(issue);
  return (
    <>
      {groups.map((group) => (
        <section className={`group cat-${group.category.slug}`} key={group.category.slug}>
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
      ))}
    </>
  );
}
