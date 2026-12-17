import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EntryList } from "@/components/entry-list";
import { SiteFrame } from "@/components/site-frame";
import { Icon } from "@/components/svg-sprite";
import { categoryRoute } from "@/data/category-catalog.mjs";
import { getCategories, getCategoryFeed } from "@/data/issues";
import { categoryPresentation } from "@/lib/category-presentation";
import { categoryPath, formatIssueLabel, issuePath } from "@/lib/paths";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = true;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getCategories();
  const route = categoryRoute(categories, slug);
  if (!route) return { title: "没有这一页" };
  if (route.kind === "redirect") return { title: "分类" };
  return { title: `${route.category.name} · 分类` };
}

export default async function CategoryDetailPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const categories = await getCategories();
  const route = categoryRoute(categories, slug);
  if (!route) notFound();
  if (route.kind === "redirect") redirect(route.href);
  const category = route.category;
  const presentation = categoryPresentation(category);
  const feed = await getCategoryFeed(category.slug);

  return (
    <SiteFrame current="categories">
      <div className={`page-head ${presentation.className}`} style={presentation.style}>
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
        {categories.map((item) => {
          const itemPresentation = categoryPresentation(item);
          return (
            <Link
              key={item.slug}
              className={itemPresentation.className}
              style={itemPresentation.style}
              href={categoryPath(item.slug)}
              aria-current={item.slug === category.slug ? "page" : undefined}
            >
              <span className="dot" />
              {item.name}
            </Link>
          );
        })}
      </nav>
      {feed.length === 0 ? (
        <p className="page-sub">这个分类下还没有条目。</p>
      ) : (
        feed.map((item) => (
          <section className={`by-issue ${presentation.className}`} key={item.issue.number} style={presentation.style}>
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
