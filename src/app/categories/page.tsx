import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { Icon } from "@/components/svg-sprite";
import { CATEGORIES } from "@/data/categories";
import { categoryPath } from "@/lib/paths";

export const metadata: Metadata = {
  title: "分类",
};

export default function CategoriesPage() {
  return (
    <SiteFrame current="categories">
      <div className="page-head">
        <h2 className="page-title">分类</h2>
        <p className="page-sub">按你想看的内容浏览各期条目</p>
      </div>
      <ul className="cat-grid">
        {CATEGORIES.map((category) => (
          <li className={`cat-${category.slug}`} key={category.slug}>
            <Link href={categoryPath(category.slug)}>
              <span className="ico">
                <Icon id={category.iconId} />
              </span>
              <span>
                <span className="name">{category.name}</span>
                <span className="desc">{category.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </SiteFrame>
  );
}
