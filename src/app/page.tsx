import Link from "next/link";
import { IssueCover } from "@/components/issue-cover";
import { PastIssueList } from "@/components/past-issue-list";
import { SiteFrame } from "@/components/site-frame";
import { getLatestIssue, getPastIssues } from "@/data/issues";
import { formatIssueLabel, issuePath } from "@/lib/paths";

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

  const past = await getPastIssues();

  return (
    <SiteFrame current="home">
      <Link className="hero-issue" href={issuePath(latest.number)}>
        <div className="hero-top">
          <span className="badge">最新一期</span>
          <h2 className="issue-title">{formatIssueLabel(latest.number)}</h2>
          <p className="issue-date">{latest.date}</p>
        </div>
        <IssueCover issue={latest} />
        <section className="intro">
          <h2>本期导读</h2>
          <p>{latest.intro}</p>
        </section>
      </Link>
      <section className="past" aria-labelledby="past-heading">
        <div className="past-head">
          <h2 id="past-heading">往期</h2>
          <p>按期号倒序排列</p>
        </div>
        <PastIssueList issues={past} />
      </section>
    </SiteFrame>
  );
}
