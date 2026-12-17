import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { IssueCover } from "@/components/issue-cover";
import { IssueGroups } from "@/components/issue-groups";
import { IssuePager } from "@/components/issue-pager";
import { SiteFrame } from "@/components/site-frame";
import { getCategories, getIssue, getIssues, getIssueNeighbors, parseIssueNumber } from "@/data/issues";
import { formatIssueLabel, issueSegment } from "@/lib/paths";

type IssuePageProps = {
  params: Promise<{ number: string }>;
};

export const dynamicParams = true;

export async function generateStaticParams() {
  const issues = await getIssues();
  return issues.map((issue) => ({ number: issueSegment(issue.number) }));
}

async function loadIssue(raw: string) {
  if (raw === "0") permanentRedirect("/issues/00/");
  const number = parseIssueNumber(raw);
  if (number === null) return null;
  return getIssue(number);
}

export async function generateMetadata({ params }: IssuePageProps): Promise<Metadata> {
  const { number } = await params;
  const issue = await loadIssue(number);
  if (!issue) return { title: "没有这一页" };
  return { title: formatIssueLabel(issue.number) };
}

export default async function IssuePage({ params }: IssuePageProps) {
  const { number: raw } = await params;
  const issue = await loadIssue(raw);
  if (!issue) notFound();
  const neighbors = await getIssueNeighbors(issue.number);
  const categories = await getCategories();

  return (
    <SiteFrame current={null}>
      <div className="issue-hero">
        <div className="issue-head">
          <h2 className="issue-title">{formatIssueLabel(issue.number)}</h2>
          <p className="issue-date">{issue.date}</p>
        </div>
        <IssueCover issue={issue} />
        <section className="intro">
          <h2>本期导读</h2>
          <p>{issue.intro}</p>
        </section>
      </div>
      <IssueGroups issue={issue} categories={categories} />
      <IssuePager previous={neighbors.previous} next={neighbors.next} />
    </SiteFrame>
  );
}
