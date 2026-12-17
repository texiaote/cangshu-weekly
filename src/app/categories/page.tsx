import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { Icon } from "@/components/svg-sprite";
import { getCategories } from "@/data/issues";
import { categoryPresentation } from "@/lib/category-presentation";
import { categoryPath } from "@/lib/paths";

export const metadata: Metadata = {
  title: "分类",
};

export default async function CategoriesPage() {
  const categories = await getCategories();
  return (
    <SiteFrame current="categories">
      <div className="page-head">
        <h2 className="page-title">分类</h2>
        <p className="page-sub">按你想看的内容浏览各期条目</p>
      </div>
      <ul className="cat-grid">
        {categories.map((category) => {
          const presentation = categoryPresentation(category);
          return (
            <li className={presentation.className} key={category.slug} style={presentation.style}>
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
          );
        })}
      </ul>
    </SiteFrame>
  );
}
