import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EntryList } from "@/components/entry-list";
import { SiteFrame } from "@/components/site-frame";
import { Icon } from "@/components/svg-sprite";
import { CATEGORIES, getCategory, isCategorySlug, isLegacyCategorySlug } from "@/data/categories";
import { getCategoryFeed } from "@/data/issues";
import type { CategorySlug } from "@/data/types";
import { categoryPath, formatIssueLabel, issuePath } from "@/lib/paths";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ slug: category.slug }));
}

function readSlug(value: string): CategorySlug | null {
  if (!isCategorySlug(value)) return null;
  return value;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (isLegacyCategorySlug(slug)) return { title: "分类" };
  const categorySlug = readSlug(slug);
  if (!categorySlug) return { title: "没有这一页" };
  const category = getCategory(categorySlug);
  return { title: `${category.name} · 分类` };
}

export default async function CategoryDetailPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  if (isLegacyCategorySlug(slug)) redirect("/categories/");
  const categorySlug = readSlug(slug);
  if (!categorySlug) notFound();
  const category = getCategory(categorySlug);
  const feed = await getCategoryFeed(category.slug);

  return (
    <SiteFrame current="categories">
      <div className={`page-head cat-${category.slug}`}>
        <h2 className="page-title">
          <Icon id={category.iconId} />
          {category.name}
        </h2>
        <p className="page-sub">该分类下各期的条目</p>
      </div>
      <nav className="cat-tabs" aria-label="分类切换">
        <Link href="/categories/">
          <span className="dot" />
          全部分类
        </Link>
        {CATEGORIES.map((item) => (
          <Link
            key={item.slug}
            className={`cat-${item.slug}`}
            href={categoryPath(item.slug)}
            aria-current={item.slug === category.slug ? "page" : undefined}
          >
            <span className="dot" />
            {item.name}
          </Link>
        ))}
      </nav>
      {feed.length === 0 ? (
        <p className="page-sub">这个分类下还没有条目。</p>
      ) : (
        feed.map((item) => (
          <section className={`by-issue cat-${category.slug}`} key={item.issue.number}>
            <p className="issue-label">
              <Link href={issuePath(item.issue.number)}>{formatIssueLabel(item.issue.number)}</Link>
              <span className="d">{item.issue.date}</span>
            </p>
            <EntryList entries={item.entries} issueNumber={item.issue.number} />
          </section>
        ))
      )}
    </SiteFrame>
  );
}
