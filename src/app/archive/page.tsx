import type { Metadata } from "next";
import { IssueList } from "@/components/issue-list";
import { SiteFrame } from "@/components/site-frame";
import { Icon } from "@/components/svg-sprite";
import { getIssues } from "@/data/issues";

export const metadata: Metadata = {
  title: "往期",
};

export default async function ArchivePage() {
  const issues = await getIssues();
  return (
    <SiteFrame current="archive">
      <div className="page-head">
        <h2 className="page-title">
          <Icon id="i-seed" />
          往期
        </h2>
        <p className="page-sub">按期号倒序排列</p>
      </div>
      <IssueList issues={issues} />
    </SiteFrame>
  );
}
