import Link from "next/link";
import { IssueCover } from "@/components/issue-cover";
import { IssueGroups } from "@/components/issue-groups";
import { IssueList } from "@/components/issue-list";
import { SiteFrame } from "@/components/site-frame";
import { Icon } from "@/components/svg-sprite";
import { getLatestIssue, getPastIssues } from "@/data/issues";
import { categoryPath, formatIssueLabel } from "@/lib/paths";
import { visibleGroups } from "@/lib/view";

const HOME_PAST_LIMIT = 3;

export default async function HomePage() {
  const latest = await getLatestIssue();
  if (!latest) {
    return (
      <SiteFrame current="home">
        <div className="page-head">
          <h2 className="page-title">仓鼠周刊</h2>
          <p className="page-sub">还没有一期周刊。当前使用占位数据，新的一期加进去之后会显示在这里。</p>
        </div>
      </SiteFrame>
    );
  }

  const groups = visibleGroups(latest);
  const past = await getPastIssues(HOME_PAST_LIMIT);

  return (
    <SiteFrame current="home">
      <section className="latest-card">
        <div className="latest-top">
          <span className="badge">最新一期</span>
          <h2 className="issue-title">{formatIssueLabel(latest.number)}</h2>
          <p className="issue-date">{latest.date}</p>
        </div>
        <IssueCover issue={latest} />
        <section className="intro">
          <h2>本期导读</h2>
          <p>{latest.intro}</p>
        </section>
        <div className="chips">
          {groups.map((group) => (
            <Link key={group.category.slug} className={`chip cat-${group.category.slug}`} href={categoryPath(group.category.slug)}>
              <span className="dot" />
              {group.category.name}
            </Link>
          ))}
        </div>
      </section>
      <IssueGroups issue={latest} />
      {past.length > 0 ? (
        <>
          <h2 className="section-label">
            <Icon id="i-seed" />
            往期
          </h2>
          <IssueList issues={past} />
          <p className="more">
            <Link href="/archive/">查看全部往期 →</Link>
          </p>
        </>
      ) : null}
    </SiteFrame>
  );
}
